import { describe, expect, it } from 'vitest'
import type { KnowledgeEntry } from '@shared/types'
import { searchEntries } from '../knowledge-search'

const entry = (overrides: Partial<KnowledgeEntry>): KnowledgeEntry => ({
  id: overrides.title ?? 'id',
  title: 'Title',
  summary: '',
  keywords: '',
  body: '',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
})

const potatoes = entry({
  title: 'Krumpli típusok',
  keywords: 'burgonya, potato',
  body: 'Viaszos és lisztes.',
})
const rice = entry({ title: 'Rice ratio', body: 'Two parts water, one part rice.' })

describe('searchEntries', () => {
  it('returns everything for an empty query', () => {
    expect(searchEntries([potatoes, rice], '  ').map((m) => m.entry)).toEqual([potatoes, rice])
  })

  it('matches the title, ignoring case and accents', () => {
    expect(searchEntries([potatoes, rice], 'TIPUSOK').map((m) => m.entry)).toEqual([potatoes])
  })

  it('matches the body', () => {
    expect(searchEntries([potatoes, rice], 'water').map((m) => m.entry)).toEqual([rice])
  })

  it('matches the summary', () => {
    const soup = entry({ title: 'Soup', summary: 'Simmer, never boil.' })
    expect(searchEntries([soup, rice], 'simmer').map((m) => m.entry)).toEqual([soup])
  })

  it('requires every word, across title and body', () => {
    expect(searchEntries([rice], 'ratio water')).toHaveLength(1)
    expect(searchEntries([rice], 'ratio pasta')).toHaveLength(0)
  })

  it('reports the keyword when only the keywords match', () => {
    const [match] = searchEntries([potatoes], 'burgonya')
    expect(match.keywordMatch).toBe('burgonya')
  })

  it('reports no keyword when the title or body matches too', () => {
    expect(searchEntries([potatoes], 'krumpli')[0].keywordMatch).toBeUndefined()
    expect(searchEntries([potatoes], 'krumpli burgonya')[0].keywordMatch).toBe('burgonya')
  })
})
