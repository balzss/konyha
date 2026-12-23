import { normalize, searchWords } from '@/lib/search'

/**
 * Splits text into segments for highlighting the words of a search query,
 * accent-insensitive and case-insensitive. Overlapping matches are merged.
 * Returns an array of { text, match } segments.
 */
export function highlightSegments(
  text: string,
  query: string
): Array<{ text: string; match: boolean }> {
  const normText = normalize(text)
  const ranges: Array<[number, number]> = []
  for (const word of searchWords(query)) {
    for (let idx = normText.indexOf(word); idx !== -1; idx = normText.indexOf(word, idx + 1)) {
      ranges.push([idx, idx + word.length])
    }
  }
  if (ranges.length === 0) return [{ text, match: false }]

  ranges.sort((a, b) => a[0] - b[0])
  const merged: Array<[number, number]> = []
  for (const range of ranges) {
    const last = merged[merged.length - 1]
    if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1])
    else merged.push([...range])
  }

  const segments: Array<{ text: string; match: boolean }> = []
  let cursor = 0
  for (const [start, end] of merged) {
    if (start > cursor) segments.push({ text: text.slice(cursor, start), match: false })
    segments.push({ text: text.slice(start, end), match: true })
    cursor = end
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor), match: false })
  return segments
}
