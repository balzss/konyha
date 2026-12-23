import { normalize, searchWords } from '@/lib/search'

export type ListBlock = { type: 'list'; ordered: boolean; items: ListItem[] }
export type ListItem = { text: string; /** Lists indented under this item */ children: ListBlock[] }
export type BodyBlock =
  | { type: 'heading'; level: 1 | 2; text: string }
  | ListBlock
  | { type: 'paragraph'; text: string }

const HEADING = /^(#{1,2}) (.*)$/
const BULLET = /^[-*] (.*)$/
const NUMBERED = /^\d+\. (.*)$/

/** A list being built, with the indent its items start at and where its parent keeps it. */
type OpenList = { indent: number; list: ListBlock; siblings: BodyBlock[] }

/**
 * Groups the lines of an entry body into headings, lists and paragraphs. A blank line ends a
 * paragraph or list. Lines inside a paragraph stay together with their line breaks. A list line
 * indented further than the one before it starts a sublist under that item.
 */
export function parseBody(body: string): BodyBlock[] {
  const blocks: BodyBlock[] = []
  let paragraph: string[] = []
  // The lists the current line can continue, outermost first. Empty once a list has ended.
  let open: OpenList[] = []

  const flushParagraph = () => {
    if (paragraph.length > 0) blocks.push({ type: 'paragraph', text: paragraph.join('\n') })
    paragraph = []
  }

  for (const line of body.split(/\r?\n/)) {
    const text = line.trim()
    if (text === '') {
      flushParagraph()
      open = []
      continue
    }

    const heading = HEADING.exec(text)
    if (heading) {
      flushParagraph()
      open = []
      blocks.push({ type: 'heading', level: heading[1].length === 1 ? 1 : 2, text: heading[2] })
      continue
    }

    const bullet = BULLET.exec(text)
    const numbered = bullet ? null : NUMBERED.exec(text)
    const item = bullet ?? numbered
    if (item) {
      flushParagraph()
      const ordered = numbered !== null
      const indent = line.length - line.trimStart().length
      const entry: ListItem = { text: item[1], children: [] }

      // Step back out of lists that are indented deeper than this line
      while (open.length > 1 && open[open.length - 1].indent > indent) open.pop()
      let current = open[open.length - 1]

      if (current && indent > current.indent) {
        // Deeper than the list so far: a sublist under its last item
        const parent = current.list.items[current.list.items.length - 1]
        const list: ListBlock = { type: 'list', ordered, items: [entry] }
        parent.children.push(list)
        open.push({ indent, list, siblings: parent.children })
      } else if (current && current.list.ordered === ordered) {
        current.list.items.push(entry)
      } else {
        // The first list, or the same level switching between bullets and numbers
        const list: ListBlock = { type: 'list', ordered, items: [entry] }
        const siblings = current ? current.siblings : blocks
        siblings.push(list)
        current = { indent: current ? current.indent : indent, list, siblings }
        open[Math.max(open.length - 1, 0)] = current
      }
      continue
    }

    open = []
    paragraph.push(text)
  }
  flushParagraph()
  return blocks
}

/** Shows "->" as an arrow. */
export const withArrows = (text: string) => text.replaceAll('->', '→')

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
        .map((segment) => withArrows(segment.text))
        .join('')
    )
    .filter((line) => line !== '')
  const matching = lines.find((line) => words.some((word) => normalize(line).includes(word)))
  return matching ?? lines[0] ?? ''
}
