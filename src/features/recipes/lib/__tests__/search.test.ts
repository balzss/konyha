import { describe, expect, it } from 'vitest'
import { searchRecipes } from '../search'
import type { Recipe } from '@shared/types'

const makeRecipe = (overrides: Partial<Recipe>): Recipe => ({
  id: overrides.title ?? 'id',
  title: 'Recipe',
  ingredients: [],
  instructions: [],
  notes: [],
  tags: [],
  status: 'ready_public',
  totalTime: null,
  yield: null,
  createdAt: new Date(0),
  updatedAt: new Date(0),
  ...overrides,
})

describe('searchRecipes', () => {
  it('returns no results for a blank query', () => {
    const results = searchRecipes([makeRecipe({ title: 'Soup' })], '  ')
    expect(results.readyTitleMatches).toEqual([])
    expect(results.contentMatches).toEqual([])
  })

  it('groups title matches by status', () => {
    const ready = makeRecipe({ title: 'Tomato soup', status: 'ready_public' })
    const dev = makeRecipe({ title: 'Tomato tart', status: 'development' })
    const results = searchRecipes([dev, ready], 'tomato')
    expect(results.readyTitleMatches).toEqual([ready])
    expect(results.developmentTitleMatches).toEqual([dev])
  })

  it('ignores case and accents', () => {
    const recipe = makeRecipe({ title: 'Gulyásleves' })
    expect(searchRecipes([recipe], 'GULYAS').readyTitleMatches).toEqual([recipe])
  })

  it('puts titles starting with the query first', () => {
    const inner = makeRecipe({ title: 'Cream of tomato' })
    const prefix = makeRecipe({ title: 'Tomato soup' })
    expect(searchRecipes([inner, prefix], 'tomato').readyTitleMatches).toEqual([prefix, inner])
  })

  it('finds ingredients, instructions and notes, in that order of priority', () => {
    const byIngredient = makeRecipe({
      title: 'A',
      ingredients: [{ label: '', items: ['2 cloves garlic'] }],
      notes: ['garlic is optional'],
    })
    const byInstruction = makeRecipe({ title: 'B', instructions: ['Crush the garlic'] })
    const byNote = makeRecipe({ title: 'C', notes: ['Try roasted garlic'] })
    const { contentMatches } = searchRecipes([byIngredient, byInstruction, byNote], 'garlic')
    expect(contentMatches.map((m) => [m.recipe.title, m.matches[0].kind])).toEqual([
      ['A', 'ingredient'],
      ['B', 'instruction'],
      ['C', 'note'],
    ])
    expect(contentMatches[0].matches[0].text).toBe('2 cloves garlic')
  })

  it('does not repeat a title match under content matches', () => {
    const recipe = makeRecipe({ title: 'Garlic bread', notes: ['more garlic'] })
    const results = searchRecipes([recipe], 'garlic')
    expect(results.readyTitleMatches).toEqual([recipe])
    expect(results.contentMatches).toEqual([])
  })

  describe('with several words', () => {
    it('matches a title that has every word in any order', () => {
      const recipe = makeRecipe({ title: 'Csirke rizzsel' })
      const other = makeRecipe({ title: 'Csirke leves' })
      expect(searchRecipes([recipe, other], 'rizs csirke').readyTitleMatches).toEqual([])
      expect(searchRecipes([recipe, other], 'rizz csirke').readyTitleMatches).toEqual([recipe])
    })

    it('matches words spread over different lines of the recipe', () => {
      const recipe = makeRecipe({
        title: 'Pörkölt',
        ingredients: [{ label: '', items: ['500 g csirke'] }],
        instructions: ['Add the rice at the end'],
      })
      const { contentMatches } = searchRecipes([recipe], 'csirke rice')
      expect(contentMatches.map((m) => m.recipe)).toEqual([recipe])
    })

    it('does not match when one word is missing', () => {
      const recipe = makeRecipe({ title: 'Soup', ingredients: [{ label: '', items: ['carrot'] }] })
      const results = searchRecipes([recipe], 'carrot potato')
      expect(results.readyTitleMatches).toEqual([])
      expect(results.contentMatches).toEqual([])
    })

    it('puts a recipe with words in both the title and the content under content matches', () => {
      const recipe = makeRecipe({ title: 'Tomato tart', instructions: ['Bake with basil'] })
      const results = searchRecipes([recipe], 'tomato basil')
      expect(results.readyTitleMatches).toEqual([])
      expect(results.contentMatches).toEqual([
        { recipe, matches: [{ kind: 'instruction', text: 'Bake with basil' }] },
      ])
    })

    it('shows the line with the most words first', () => {
      const recipe = makeRecipe({
        title: 'A',
        ingredients: [{ label: '', items: ['1 onion', '2 onion rings with garlic'] }],
      })
      const { contentMatches } = searchRecipes([recipe], 'garlic onion')
      expect(contentMatches[0].matches).toEqual([
        { kind: 'ingredient', text: '2 onion rings with garlic' },
      ])
    })

    it('shows one line for each word that no earlier line has', () => {
      const recipe = makeRecipe({
        title: 'A',
        ingredients: [{ label: '', items: ['1 onion', '2 cloves garlic'] }],
        instructions: ['Fry the onion', 'Add the garlic and pepper'],
        notes: ['Serve with rice'],
      })
      const { contentMatches } = searchRecipes([recipe], 'onion garlic rice')
      expect(contentMatches[0].matches).toEqual([
        { kind: 'ingredient', text: '1 onion' },
        { kind: 'ingredient', text: '2 cloves garlic' },
        { kind: 'note', text: 'Serve with rice' },
      ])
    })

    it('ranks titles starting with the first word first', () => {
      const inner = makeRecipe({ title: 'Cream of tomato soup' })
      const prefix = makeRecipe({ title: 'Tomato soup' })
      expect(searchRecipes([inner, prefix], 'tomato soup').readyTitleMatches).toEqual([
        prefix,
        inner,
      ])
    })
  })
})
