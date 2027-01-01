import { describe, expect, it } from 'vitest'
import { getArticle } from '../article'

const huArticle = (word: string) => getArticle('hu', word)

describe('huArticle', () => {
  it('uses "az" before a vowel, long or short', () => {
    for (const word of [
      'Anna',
      'Ágnes',
      'Eszter',
      'Ilona',
      'Óbuda',
      'Ödön',
      'Őze',
      'Ubul',
      'Üllői',
    ]) {
      expect(huArticle(word)).toBe('az')
    }
  })

  it('uses "a" before a consonant, including digraphs', () => {
    for (const word of ['Béla', 'Zoltán', 'Gyula', 'Szilvia', 'Hús', 'Yvett']) {
      expect(huArticle(word)).toBe('a')
    }
  })

  it('skips quotes and other leading punctuation', () => {
    expect(huArticle('"Almás pite"')).toBe('az')
    expect(huArticle('„Gulyás”')).toBe('a')
  })

  it('reads numbers as they are spoken', () => {
    for (const n of ['1', '5', '50', '500', '1000', '1500']) expect(huArticle(n)).toBe('az')
    for (const n of ['2', '3', '4', '6', '7', '8', '9', '10', '11', '100', '2000']) {
      expect(huArticle(n)).toBe('a')
    }
  })

  it('falls back to "a" for an empty string', () => {
    expect(huArticle('')).toBe('a')
  })

  it('gives no article in languages that do not need one', () => {
    expect(getArticle('en', 'Anna')).toBe('')
  })
})
