import { describe, expect, it } from 'vitest'
import { normalize, searchWords } from '../search'

describe('normalize', () => {
  it('lowercases and strips accents, including Hungarian long vowels', () => {
    expect(normalize('Őszibarack ÜRÖM Tűz')).toBe('oszibarack urom tuz')
  })
})

describe('searchWords', () => {
  it('splits a query into normalized words', () => {
    expect(searchWords('  Krumpli   TÍPUS ')).toEqual(['krumpli', 'tipus'])
    expect(searchWords('   ')).toEqual([])
  })
})
