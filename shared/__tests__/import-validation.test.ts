import { describe, it, expect } from 'vitest'
import { isValidDatabaseSchema, normalizeImportData, validateUniqueIds } from '../import-validation'

const library = (recipe: Record<string, unknown>) => ({
  recipes: [
    {
      id: 'r1',
      title: 'Soup',
      ingredients: [{ label: '', items: ['water'] }],
      instructions: ['Boil'],
      tags: [],
      ...recipe,
    },
  ],
  tags: [],
  userConfig: { language: 'en' },
  shoppingList: [],
})

describe('ingredients on import', () => {
  it('wraps legacy string lists in one group', () => {
    const [recipe] = normalizeImportData(library({ ingredients: ['flour', 'milk'] })).recipes
    expect(recipe.ingredients).toEqual([{ label: '', items: ['flour', 'milk'] }])
  })

  it('keeps groups and removes empty entries', () => {
    const ingredients = [
      { label: 'Dough', items: ['flour', ''] },
      { label: 'Sauce', items: ['tomato'] },
    ]
    expect(normalizeImportData(library({ ingredients })).recipes[0].ingredients).toEqual([
      { label: 'Dough', items: ['flour'] },
      { label: 'Sauce', items: ['tomato'] },
    ])
  })

  it('rejects a list that mixes text and groups', () => {
    const mixed = library({ ingredients: ['flour', { label: 'Sauce', items: ['tomato'] }] })
    expect(isValidDatabaseSchema(mixed)).toBe(false)
  })

  it('rejects malformed groups', () => {
    expect(isValidDatabaseSchema(library({ ingredients: [{ label: 'x' }] }))).toBe(false)
  })
})

describe('normalizeImportData notes', () => {
  it('gives recipes from older files an empty list of notes', () => {
    expect(normalizeImportData(library({})).recipes[0].notes).toEqual([])
  })

  it('keeps notes that are text', () => {
    const [recipe] = normalizeImportData(library({ notes: ['less salt', 'from Grandma'] })).recipes
    expect(recipe.notes).toEqual(['less salt', 'from Grandma'])
  })

  it('drops entries that are not text, and values that are not a list', () => {
    expect(
      normalizeImportData(library({ notes: ['ok', 3, null, { a: 1 }] })).recipes[0].notes
    ).toEqual(['ok'])
    expect(normalizeImportData(library({ notes: 'one long string' })).recipes[0].notes).toEqual([])
  })
})

describe('normalizeImportData ideas', () => {
  const idea = {
    id: 'i1',
    title: 'Ramen',
    notes: ['try miso'],
    createdAt: '2026-01-01T00:00:00.000Z',
  }

  it('gives files from before ideas existed an empty list', () => {
    expect(normalizeImportData(library({})).ideas).toEqual([])
  })

  it('keeps well-formed ideas in order', () => {
    const data = { ...library({}), ideas: [idea, { ...idea, id: 'i2', title: 'Pho' }] }
    expect(normalizeImportData(data).ideas.map((i) => i.title)).toEqual(['Ramen', 'Pho'])
  })

  it('drops ideas without an id or title, and notes that are not text', () => {
    const data = {
      ...library({}),
      ideas: [
        { ...idea, notes: ['ok', 3, null] },
        { ...idea, id: 'i2', title: '' },
        { title: 'x' },
      ],
    }
    const { ideas } = normalizeImportData(data)
    expect(ideas).toHaveLength(1)
    expect(ideas[0].notes).toEqual(['ok'])
  })

  it('rejects duplicate idea ids', () => {
    const data = normalizeImportData({ ...library({}), ideas: [idea, idea] })
    expect(validateUniqueIds(data).valid).toBe(false)
  })
})

describe('userConfig on import', () => {
  it('accepts a file that carries a site name, and drops it', () => {
    const old = { ...library({}), userConfig: { name: 'KONYHA', language: 'en' } }
    expect(isValidDatabaseSchema(old)).toBe(true)
    expect(normalizeImportData(old).userConfig).not.toHaveProperty('name')
  })
})

describe('normalizeImportData knowledge', () => {
  const entry = {
    id: 'k1',
    title: 'Potatoes',
    summary: 'Waxy or floury.',
    keywords: 'burgonya',
    body: '# Types',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-02-01T00:00:00.000Z',
  }

  it('gives files from before the knowledge base existed an empty list', () => {
    expect(normalizeImportData(library({})).knowledge).toEqual([])
  })

  it('keeps well-formed entries in order', () => {
    const data = { ...library({}), knowledge: [entry, { ...entry, id: 'k2', title: 'Rice' }] }
    expect(normalizeImportData(data).knowledge.map((e) => e.title)).toEqual(['Potatoes', 'Rice'])
  })

  it('keeps the summary', () => {
    const { knowledge } = normalizeImportData({ ...library({}), knowledge: [entry] })
    expect(knowledge[0].summary).toBe('Waxy or floury.')
  })

  it('fills in missing text and dates, and drops entries without an id or title', () => {
    const data = {
      ...library({}),
      knowledge: [
        { id: 'k1', title: 'Bare', createdAt: entry.createdAt },
        { ...entry, id: 'k2', title: '' },
        { title: 'x' },
      ],
    }
    const { knowledge } = normalizeImportData(data)
    expect(knowledge).toEqual([
      {
        id: 'k1',
        title: 'Bare',
        summary: '',
        keywords: '',
        body: '',
        createdAt: entry.createdAt,
        updatedAt: entry.createdAt,
      },
    ])
  })

  it('rejects duplicate entry ids', () => {
    const data = normalizeImportData({ ...library({}), knowledge: [entry, entry] })
    expect(validateUniqueIds(data).valid).toBe(false)
  })
})
