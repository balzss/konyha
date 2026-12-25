import type { KnowledgeEntry } from '@shared/types'
import { normalize, searchWords } from '@/lib/search'

export type KnowledgeMatch = {
  entry: KnowledgeEntry
  /** Set when the keywords are the only reason the entry matched, so the result isn't a mystery */
  keywordMatch?: string
}

/**
 * Entries that contain every word of the query in their title, summary, keywords or body, ignoring case and
 * accents. Input order is kept. An empty query matches everything.
 */
export function searchEntries(entries: KnowledgeEntry[], query: string): KnowledgeMatch[] {
  const words = searchWords(query)
  if (words.length === 0) return entries.map((entry) => ({ entry }))

  const matches: KnowledgeMatch[] = []
  for (const entry of entries) {
    const text = normalize(`${entry.title}\n${entry.summary}\n${entry.body}`)
    const all = `${text}\n${normalize(entry.keywords)}`
    if (!words.every((word) => all.includes(word))) continue
    if (words.every((word) => text.includes(word))) {
      matches.push({ entry })
      continue
    }
    const keywordMatch = entry.keywords
      .split(',')
      .map((keyword) => keyword.trim())
      .filter((keyword) => words.some((word) => normalize(keyword).includes(word)))
      .join(', ')
    matches.push({ entry, keywordMatch })
  }
  return matches
}
