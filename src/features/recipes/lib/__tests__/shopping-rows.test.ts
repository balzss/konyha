import { describe, it, expect } from 'vitest'
import {
  buildShoppingRows,
  selectedTexts,
  type ShoppingRow,
} from '@/features/recipes/lib/shopping-rows'
import { SHOPPING_ITEM_MAX_LENGTH, type GroupData } from '@shared/types'

const groups: GroupData[] = [
  { label: '', items: ['2 eggs', '300 g flour'] },
  { label: 'Sauce', items: ['1 tbsp sugar', 'salt'] },
]

describe('buildShoppingRows', () => {
  it('makes one row per line, keyed like the ingredient list, and selects the ticked ones', () => {
    const rows = buildShoppingRows(groups, 1, '.', new Set(['0:1', '1:0']), [])
    expect(rows.map((row) => [row.key, row.group, row.text, row.selected])).toEqual([
      ['0:0', '', '2 eggs', false],
      ['0:1', '', '300 g flour', true],
      ['1:0', 'Sauce', '1 tbsp sugar', true],
      ['1:1', 'Sauce', 'salt', false],
    ])
  })

  it('uses the scaled amounts', () => {
    const rows = buildShoppingRows(groups, 2, ',', new Set(['0:0']), [])
    expect(rows[0].text).toBe('4 eggs')
  })

  it('flags lines with the same name as an item on the list and leaves them unselected', () => {
    const list = [
      { text: '3 Eggs', checked: false },
      { text: 'milk', checked: true },
    ]
    const rows = buildShoppingRows(groups, 1, '.', new Set(['0:0', '0:1']), list)
    expect(rows[0]).toMatchObject({ onList: true, similarTo: null, selected: false })
    expect(rows[1]).toMatchObject({ onList: false, similarTo: null, selected: true })
  })

  it('matches checked items on the list too', () => {
    const rows = buildShoppingRows(groups, 1, '.', new Set(['1:1']), [
      { text: 'Salt', checked: true },
    ])
    expect(rows[3]).toMatchObject({ onList: true, selected: false })
  })

  it('points out a similar item without changing the tick', () => {
    const list = [{ text: 'sugar', checked: false }]
    const rows = buildShoppingRows(groups, 1, '.', new Set(['1:0']), list)
    expect(rows[2]).toMatchObject({ onList: false, similarTo: 'sugar', selected: true })
  })

  it('treats 1kg and 1 kg alike', () => {
    const rows = buildShoppingRows([{ label: '', items: ['1 kg potatoes'] }], 1, '.', new Set(), [
      { text: '1kg potatoes', checked: false },
    ])
    expect(rows[0]).toMatchObject({ onList: true })
  })
})

describe('selectedTexts', () => {
  const row = (text: string, selected: boolean): ShoppingRow => ({
    key: text,
    group: '',
    text,
    selected,
    onList: false,
    similarTo: null,
  })

  it('returns trimmed texts of selected rows and skips blank ones', () => {
    expect(selectedTexts([row(' 2 eggs ', true), row('flour', false), row('  ', true)])).toEqual([
      '2 eggs',
    ])
  })

  it('cuts texts to the length the list accepts', () => {
    const [text] = selectedTexts([row('x'.repeat(SHOPPING_ITEM_MAX_LENGTH + 10), true)])
    expect(text).toHaveLength(SHOPPING_ITEM_MAX_LENGTH)
  })
})
