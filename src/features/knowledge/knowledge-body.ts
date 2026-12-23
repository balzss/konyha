import { normalize, searchWords } from '@/lib/search'

export type BodyBlock =
  | { type: 'heading'; level: 1 | 2; text: string }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'paragraph'; text: string }

const HEADING = /^(#{1,2}) (.*)$/
const BULLET = /^[-*] (.*)$/
const NUMBERED = /^\d+\. (.*)$/

/**
 * Groups the lines of an entry body into headings, lists and paragraphs. A blank line ends a
 * paragraph or list. Lines inside a paragraph stay together with their line breaks.
 */
export function parseBody(body: string): BodyBlock[] {
  const blocks: BodyBlock[] = []
  let paragraph: string[] = []
  // A blank line closes the list before it, so the next item starts a new one
  let listOpen = false

  const flushParagraph = () => {
    if (paragraph.length > 0) blocks.push({ type: 'paragraph', text: paragraph.join('\n') })
    paragraph = []
  }

  for (const line of body.split(/\r?\n/)) {
    const text = line.trim()
    if (text === '') {
      flushParagraph()
      listOpen = false
      continue
    }

    const heading = HEADING.exec(text)
    if (heading) {
      flushParagraph()
      listOpen = false
      blocks.push({ type: 'heading', level: heading[1].length === 1 ? 1 : 2, text: heading[2] })
      continue
    }

    const bullet = BULLET.exec(text)
    const numbered = bullet ? null : NUMBERED.exec(text)
    const item = bullet ?? numbered
    if (item) {
      flushParagraph()
      const ordered = numbered !== null
      const last = blocks[blocks.length - 1]
      if (listOpen && last?.type === 'list' && last.ordered === ordered) last.items.push(item[1])
      else blocks.push({ type: 'list', ordered, items: [item[1]] })
      listOpen = true
      continue
    }

    listOpen = false
    paragraph.push(text)
  }
  flushParagraph()
  return blocks
}

export type InlineSegment = { type: 'text' | 'bold' | 'italic'; text: string }

// **bold** or *italic*. The text inside starts and ends with a non-space, so "2 * 3 * 4" stays text.
const INLINE = /\*\*([^*\s](?:[^*]*[^*\s])?)\*\*|\*([^*\s](?:[^*]*[^*\s])?)\*/g

/** Splits a line of text into plain, bold and italic parts. They don't nest. */
export function parseInline(text: string): InlineSegment[] {
  const segments: InlineSegment[] = []
  let cursor = 0
  for (const match of text.matchAll(INLINE)) {
    if (match.index > cursor) segments.push({ type: 'text', text: text.slice(cursor, match.index) })
    const bold = match[1] !== undefined
    segments.push({ type: bold ? 'bold' : 'italic', text: bold ? match[1] : match[2] })
    cursor = match.index + match[0].length
  }
  if (cursor < text.length) segments.push({ type: 'text', text: text.slice(cursor) })
  return segments
}

/**
 * One line of the body, without its heading or list marker, for a list of entries. It is the first
 * line that contains a word of the search query, so a match in the body is visible. Without a
 * query, or without a match in the body, it is the first line with text.
 */
export function bodyPreview(body: string, query = ''): string {
  const words = searchWords(query)
  const lines = body
    .split(/\r?\n/)
    .map((line) =>
      parseInline(line.trim().replace(/^(#{1,2} |[-*] |\d+\. )/, ''))
        .map((segment) => segment.text)
        .join('')
    )
    .filter((line) => line !== '')
  const matching = lines.find((line) => words.some((word) => normalize(line).includes(word)))
  return matching ?? lines[0] ?? ''
}
