import { describe, expect, it } from 'vitest'
import {
  DEFAULT_BOTTOM_NAV,
  DEFAULT_FEATURES,
  parseStoredBottomNav,
  parseStoredFeatures,
  resolveFeatures,
} from '../types'

describe('parseStoredFeatures', () => {
  it('reads the switches a user set', () => {
    expect(parseStoredFeatures('{"ideas":false,"knowledge":true}')).toEqual({
      ideas: false,
      knowledge: true,
    })
  })

  it('drops unknown keys and values that are not booleans', () => {
    expect(parseStoredFeatures('{"ideas":"no","nonsense":true,"archive":false}')).toEqual({
      archive: false,
    })
  })

  it('treats missing, empty and malformed text as no switches', () => {
    for (const text of [null, undefined, '', '{', 'null', '[]', '3']) {
      expect(parseStoredFeatures(text)).toEqual({})
    }
  })
})

describe('resolveFeatures', () => {
  it('fills the switches a user never set from the defaults', () => {
    expect(resolveFeatures({})).toEqual(DEFAULT_FEATURES)
    expect(resolveFeatures({ ideas: false })).toEqual({ ...DEFAULT_FEATURES, ideas: false })
  })

  it('leaves contributions off until someone turns it on', () => {
    expect(DEFAULT_FEATURES.contributions).toBe(false)
  })
})

describe('parseStoredBottomNav', () => {
  it('reads the choice in order, including an empty one', () => {
    expect(parseStoredBottomNav('["knowledge","ideas"]')).toEqual(['knowledge', 'ideas'])
    expect(parseStoredBottomNav('[]')).toEqual([])
  })

  it('drops unknown keys and repeats, and cuts the list at the limit', () => {
    expect(parseStoredBottomNav('["nonsense","ideas",3,"ideas"]')).toEqual(['ideas'])
    expect(parseStoredBottomNav('["shoppingList","ideas","knowledge","contributions"]')).toEqual([
      'shoppingList',
      'ideas',
      'knowledge',
    ])
  })

  it('never includes the archive', () => {
    expect(parseStoredBottomNav('["archive","ideas"]')).toEqual(['ideas'])
  })

  it('falls back to the default for missing, empty and malformed text', () => {
    for (const text of [null, undefined, '', '{', 'null', '{}', '3']) {
      expect(parseStoredBottomNav(text)).toEqual(DEFAULT_BOTTOM_NAV)
    }
  })
})
