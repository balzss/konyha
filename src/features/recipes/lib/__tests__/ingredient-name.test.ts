import { describe, it, expect } from 'vitest'
import {
  ingredientName,
  ingredientWords,
  sharesWords,
} from '@/features/recipes/lib/ingredient-name'

const similar = (a: string, b: string) => sharesWords(ingredientWords(a), ingredientWords(b))

describe('ingredientName', () => {
  it('drops the amount, parentheses and prep notes', () => {
    expect(ingredientName('300 g rizs')).toBe('g rizs')
    expect(ingredientName('3 garlic cloves, minced')).toBe('garlic cloves')
    expect(ingredientName('1 onion (about 150 g)')).toBe('onion')
    expect(ingredientName('Olive oil (extra virgin), for frying')).toBe('olive oil')
  })

  it('ignores case and accents', () => {
    expect(ingredientName('2 Tojás')).toBe(ingredientName('tojas'))
    expect(ingredientName('tejföl')).toBe(ingredientName('Tejfol'))
  })

  it('gives the same name for different amounts', () => {
    expect(ingredientName('500 g potatoes')).toBe(ingredientName('300 g potatoes'))
    expect(ingredientName('1 kg flour')).toBe(ingredientName('2 kg flour'))
  })

  it('returns an empty name for an empty line', () => {
    expect(ingredientName('')).toBe('')
    expect(ingredientName('  ')).toBe('')
  })
})

describe('ingredientWords', () => {
  it('drops digits, punctuation and words of one or two letters', () => {
    expect([...ingredientWords('1kg potatoes')]).toEqual(['potatoes'])
    expect([...ingredientWords('1 kg potatoes')]).toEqual(['potatoes'])
    expect([...ingredientWords('500g potatoes')]).toEqual(['potatoes'])
    expect([...ingredientWords('2 dl tej')]).toEqual(['tej'])
    expect([...ingredientWords('3 ek olaj')]).toEqual(['olaj'])
  })

  it('ignores case, accents and prep notes', () => {
    expect([...ingredientWords('2 Tojás, felvert (nagy)')]).toEqual(['tojas'])
  })

  it('keeps words of other scripts', () => {
    expect([...ingredientWords('2 молока')]).toEqual(['молока'])
  })

  it('is empty for lines with no usable word', () => {
    expect(ingredientWords('2 dl').size).toBe(0)
    expect(ingredientWords('').size).toBe(0)
  })
})

describe('sharesWords', () => {
  it('matches when every word of the shorter line is in the longer one', () => {
    expect(similar('sugar', '2 tbsp sugar')).toBe(true)
    expect(similar('olive oil', 'oil')).toBe(true)
    expect(similar('1kg potatoes', '500 g potatoes')).toBe(true)
    expect(similar('tejfol', '2 dl tejföl')).toBe(true)
  })

  it('does not match when a word of the shorter line is missing', () => {
    expect(similar('1 tbsp sugar', '1 tbsp oil')).toBe(false)
    expect(similar('tej', 'tejföl')).toBe(false)
    expect(similar('potatoes', 'potato')).toBe(false)
  })

  it('never matches a line without words', () => {
    expect(similar('2 dl', 'milk')).toBe(false)
    expect(similar('', '')).toBe(false)
  })
})
