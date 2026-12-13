import { del, get, set } from 'idb-keyval'
import type { ShoppingListItem } from '@shared/types'

const KEY = 'konyha-shopping-list-pending'

// The list the server hasn't confirmed yet. Storage can be blocked, so failures count as "nothing pending".
export const loadPendingShoppingList = () => get<ShoppingListItem[]>(KEY).catch(() => undefined)

export const savePendingShoppingList = (items: ShoppingListItem[]) =>
  set(KEY, items).catch(() => undefined)

/** Also call on sign-out so the next user on this device doesn't inherit it. */
export const clearPendingShoppingList = () => del(KEY).catch(() => undefined)
