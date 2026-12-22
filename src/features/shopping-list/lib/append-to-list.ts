import type { ShoppingListItem } from '@shared/types'

/** New items go after the open ones and before the checked ones */
export function appendToList(list: ShoppingListItem[], texts: string[]): ShoppingListItem[] {
  return [
    ...list.filter((item) => !item.checked),
    ...texts.map((text) => ({ text, checked: false })),
    ...list.filter((item) => item.checked),
  ]
}
