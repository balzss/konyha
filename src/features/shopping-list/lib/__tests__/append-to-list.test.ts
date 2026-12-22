import { describe, it, expect } from 'vitest'
import { appendToList } from '@/features/shopping-list/lib/append-to-list'

describe('appendToList', () => {
  it('puts new items after the open ones and before the checked ones', () => {
    const list = [
      { text: 'milk', checked: false },
      { text: 'bread', checked: true },
    ]
    expect(appendToList(list, ['eggs', 'flour'])).toEqual([
      { text: 'milk', checked: false },
      { text: 'eggs', checked: false },
      { text: 'flour', checked: false },
      { text: 'bread', checked: true },
    ])
  })

  it('works on an empty list and with nothing to add', () => {
    expect(appendToList([], ['eggs'])).toEqual([{ text: 'eggs', checked: false }])
    expect(appendToList([{ text: 'milk', checked: false }], [])).toEqual([
      { text: 'milk', checked: false },
    ])
  })
})
