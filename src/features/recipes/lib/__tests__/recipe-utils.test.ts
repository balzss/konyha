import { describe, it, expect } from 'vitest'
import { parseMarkdown } from '@/features/recipes/lib/recipe-utils'
import { recipeToMarkdown } from '@shared/recipe-markdown'
import type { Recipe } from '@shared/types'

describe('recipe-utils parseMarkdown', () => {
  it('parses a single minimal recipe', () => {
    const md = `# Test Recipe\n- item 1\n- item 2\n\n1. Do something\n2. Do next`
    const parsed = parseMarkdown(md)
    expect(parsed.length).toBe(1)
    const r = parsed[0]
    expect(r.title).toBe('Test Recipe')
    expect(r.ingredients).toEqual([{ label: '', items: ['item 1', 'item 2'] }])
    expect(r.instructions).toEqual(['Do something', 'Do next'])
    expect(r.yield).toBe('')
    expect(r.totalTime).toBe('')
  })

  it('parses frontmatter with synonyms (servings & duration)', () => {
    const md = `# Fancy\n---\nservings: 4 people\nduration: 45m\n---\n- a\n- b\n\n1. cook\n2. eat`
    const [r] = parseMarkdown(md)
    expect(r.yield).toBe('4 people')
    expect(r.totalTime).toBe('0:45')
  })

  it('parses multiple recipes in one markdown', () => {
    const md = `# R1\n- i1\n\n1. step\n# R2\n---\nyield: 2\ntime: 10m\n---\n- x\n- y\n\n1. s1`
    const parsed = parseMarkdown(md)
    expect(parsed.length).toBe(2)
    expect(parsed[0].title).toBe('R1')
    expect(parsed[1].yield).toBe('2')
    expect(parsed[1].totalTime).toBe('0:10')
  })

  it('returns empty array for blank input', () => {
    expect(parseMarkdown('   \n\n')).toEqual([])
  })

  it('accepts recipes without ingredients or instructions', () => {
    const md = `# OnlyTitle\n\n# WithIngredientsOnly\n- a\n- b\n\n# WithStepsOnly\n\n1. step`
    const [title, ingredients, steps] = parseMarkdown(md)
    expect(title).toMatchObject({ title: 'OnlyTitle', ingredients: [], instructions: [] })
    expect(ingredients.ingredients).toEqual([{ label: '', items: ['a', 'b'] }])
    expect(ingredients.instructions).toEqual([])
    expect(steps.ingredients).toEqual([])
    expect(steps.instructions).toEqual(['step'])
  })

  it('handles ingredients as GroupData with empty label', () => {
    const md = `# Test Recipe\n- ingredient 1\n- ingredient 2\n\n1. First step`
    const parsed = parseMarkdown(md)
    expect(parsed.length).toBe(1)
    const r = parsed[0]
    expect(r.ingredients).toEqual([
      {
        label: '',
        items: ['ingredient 1', 'ingredient 2'],
      },
    ])
  })
})

describe('recipe-utils recipeToMarkdown', () => {
  it('roundtrips recipe -> markdown -> recipe', () => {
    const recipe: Recipe = {
      id: 'r1',
      title: 'Roundtrip',
      ingredients: [{ label: '', items: ['ing 1', 'ing 2'] }],
      instructions: ['Do A', 'Do B'],
      notes: [],
      tags: [],
      yield: '3',
      totalTime: '0:15',
      archived: false,
      status: 'ready_public',
      createdAt: new Date('2025-01-01T00:00:00.000Z'),
      updatedAt: new Date('2025-01-01T00:00:00.000Z'),
    }
    const md = recipeToMarkdown(recipe)
    const parsed = parseMarkdown(md)
    expect(parsed.length).toBe(1)
    const r = parsed[0]
    expect(r.title).toBe(recipe.title)
    expect(r.ingredients).toEqual(recipe.ingredients)
    expect(r.instructions).toEqual(recipe.instructions)
    expect(r.yield).toBe(recipe.yield)
    expect(r.totalTime).toBe(recipe.totalTime)
    expect(r.status).toBe('ready_public')
  })

  it('reads the status from the metadata block and ignores unknown values', () => {
    const md = (status: string) => `# Soup\n---\nstatus: ${status}\n---\n- water\n\n1. Boil`
    expect(parseMarkdown(md('Ready'))[0].status).toBe('ready_public')
    expect(parseMarkdown(md('ready_private'))[0].status).toBe('ready_private')
    expect(parseMarkdown(md('development'))[0].status).toBe('development')
    expect(parseMarkdown(md('finished'))[0].status).toBeUndefined()
    expect(parseMarkdown('# Soup\n- water\n\n1. Boil')[0].status).toBeUndefined()
  })
})

describe('notes in markdown', () => {
  const md =
    '# Soup\n- water\n- salt\n\n1. Boil\n2. Season\n\n## Notes\n- Less salt next time\n- From Grandma'

  it('reads a trailing Notes section and keeps it out of the steps', () => {
    const [r] = parseMarkdown(md)
    expect(r.instructions).toEqual(['Boil', 'Season'])
    expect(r.notes).toEqual(['Less salt next time', 'From Grandma'])
  })

  it('accepts the heading in any case and notes without a dash', () => {
    const [r] = parseMarkdown('# Soup\n- water\n\nBoil\n\n## NOTES\nplain note')
    expect(r.instructions).toEqual(['Boil'])
    expect(r.notes).toEqual(['plain note'])
  })

  it('gives no notes when the section is missing', () => {
    expect(parseMarkdown('# Soup\n- water\n\n1. Boil')[0].notes).toEqual([])
  })

  it('keeps notes with the right recipe when several are pasted together', () => {
    const [a, b] = parseMarkdown(`${md}\n\n# Toast\n- bread\n\n1. Toast it`)
    expect(a.notes).toHaveLength(2)
    expect(b.notes).toEqual([])
    expect(b.instructions).toEqual(['Toast it'])
  })

  it('roundtrips notes and writes no section when there are none', () => {
    const recipe = {
      title: 'Soup',
      ingredients: [{ label: '', items: ['water'] }],
      instructions: ['Boil'],
      yield: '',
      totalTime: '',
    }
    expect(recipeToMarkdown({ ...recipe, notes: [] })).not.toContain('Notes')
    const out = recipeToMarkdown({ ...recipe, notes: ['a', 'b'] })
    expect(parseMarkdown(out)[0].notes).toEqual(['a', 'b'])
    expect(parseMarkdown(out)[0].instructions).toEqual(['Boil'])
  })
})

describe('ingredient groups in markdown', () => {
  const grouped = [
    { label: 'Dough', items: ['flour', 'water'] },
    { label: 'Sauce', items: ['tomato'] },
  ]
  const base = { title: 'Pizza', instructions: ['mix', 'bake'], yield: '2', totalTime: '1:00' }

  it('survives a round trip through markdown', () => {
    const md = recipeToMarkdown({ ...base, ingredients: grouped })
    expect(md).toContain('### Dough')
    const [parsed] = parseMarkdown(md)
    expect(parsed.ingredients).toEqual(grouped)
    expect(parsed.instructions).toEqual(['mix', 'bake'])
  })

  it('keeps an unlabelled group ahead of labelled ones', () => {
    const ingredients = [{ label: '', items: ['salt'] }, ...grouped]
    const [parsed] = parseMarkdown(recipeToMarkdown({ ...base, ingredients }))
    expect(parsed.ingredients).toEqual(ingredients)
  })

  it('tolerates a blank line before a group heading', () => {
    const [parsed] = parseMarkdown('# Pizza\n### A\n- x\n\n### B\n- y\n\nBake it')
    expect(parsed.ingredients).toEqual([
      { label: 'A', items: ['x'] },
      { label: 'B', items: ['y'] },
    ])
    expect(parsed.instructions).toEqual(['Bake it'])
  })

  it('skips empty ingredients instead of ending the list', () => {
    const md = recipeToMarkdown({
      ...base,
      ingredients: [{ label: '', items: ['a', '', '  ', 'b'] }],
    })
    expect(parseMarkdown(md)[0].ingredients).toEqual([{ label: '', items: ['a', 'b'] }])
    const [parsed] = parseMarkdown('# Pizza\n- a\n-\n- b\n\nBake it')
    expect(parsed.ingredients).toEqual([{ label: '', items: ['a', 'b'] }])
    expect(parsed.instructions).toEqual(['Bake it'])
  })
})
