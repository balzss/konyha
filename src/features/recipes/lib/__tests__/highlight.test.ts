import { describe, expect, it } from 'vitest'
import { highlightSegments } from '../highlight'

describe('highlightSegments', () => {
  it('returns the whole text unmarked for a blank query', () => {
    expect(highlightSegments('Tomato soup', '  ')).toEqual([{ text: 'Tomato soup', match: false }])
  })

  it('returns the whole text unmarked when nothing matches', () => {
    expect(highlightSegments('Tomato soup', 'basil')).toEqual([
      { text: 'Tomato soup', match: false },
    ])
  })

  it('marks a match and ignores case and accents', () => {
    expect(highlightSegments('Gulyásleves', 'GULYAS')).toEqual([
      { text: 'Gulyás', match: true },
      { text: 'leves', match: false },
    ])
  })

  it('marks every word of the query', () => {
    expect(highlightSegments('Tomato soup with basil', 'basil tomato')).toEqual([
      { text: 'Tomato', match: true },
      { text: ' soup with ', match: false },
      { text: 'basil', match: true },
    ])
  })

  it('marks every occurrence of a word', () => {
    expect(highlightSegments('salt and salt', 'salt')).toEqual([
      { text: 'salt', match: true },
      { text: ' and ', match: false },
      { text: 'salt', match: true },
    ])
  })

  it('merges overlapping and touching matches', () => {
    expect(highlightSegments('tomato', 'tom mato tomat')).toEqual([{ text: 'tomato', match: true }])
  })
})
