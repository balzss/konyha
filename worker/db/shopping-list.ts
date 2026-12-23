import type { ShoppingListItem } from '../../shared/types'
import type { Db, DbStatement } from './types'

export async function getShoppingList(db: Db, ownerId: string): Promise<ShoppingListItem[]> {
  const { results } = await db
    .prepare('SELECT text, checked FROM shopping_list WHERE owner_id = ? ORDER BY position')
    .bind(ownerId)
    .all<{ text: string; checked: number }>()
  return results.map((row) => ({ text: row.text, checked: Boolean(row.checked) }))
}

export function shoppingListStatements(
  db: Db,
  ownerId: string,
  items: ShoppingListItem[]
): DbStatement[] {
  return [
    db.prepare('DELETE FROM shopping_list WHERE owner_id = ?').bind(ownerId),
    ...items.map((item, index) =>
      db
        .prepare(
          'INSERT INTO shopping_list (owner_id, position, text, checked) VALUES (?, ?, ?, ?)'
        )
        .bind(ownerId, index, item.text, item.checked ? 1 : 0)
    ),
  ]
}

export async function replaceShoppingList(
  db: Db,
  ownerId: string,
  items: ShoppingListItem[]
): Promise<void> {
  await db.batch(shoppingListStatements(db, ownerId, items))
}
