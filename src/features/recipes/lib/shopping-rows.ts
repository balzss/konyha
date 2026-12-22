import {
  ingredientName,
  ingredientWords,
  sharesWords,
} from '@/features/recipes/lib/ingredient-name'
import { scaleLine, type DecimalSeparator } from '@/features/recipes/lib/scale-quantity'
import { SHOPPING_ITEM_MAX_LENGTH, type GroupData, type ShoppingListItem } from '@shared/types'

export type ShoppingRow = {
  /** `groupIndex:itemIndex`, the same key the ingredient list uses for its ticks */
  key: string
  group: string
  text: string
  selected: boolean
  /** An item with the same name is already on the shopping list */
  onList: boolean
  /** The text of a list item that looks like this line, when it isn't the same name */
  similarTo: string | null
}

/**
 * One row per ingredient line, with the amount scaled the way the page shows it. Ticked lines start
 * selected, except the ones already on the list. A similar item is only pointed out.
 */
export function buildShoppingRows(
  groups: GroupData[],
  factor: number,
  separator: DecimalSeparator,
  ticked: ReadonlySet<string>,
  list: ShoppingListItem[]
): ShoppingRow[] {
  const known = list.map((item) => ({
    text: item.text,
    name: ingredientName(item.text),
    words: ingredientWords(item.text),
  }))
  return groups.flatMap((group, groupIndex) =>
    group.items.map((item, itemIndex) => {
      const key = `${groupIndex}:${itemIndex}`
      const { amount, rest } = scaleLine(item, factor, separator)
      const text = amount + rest
      const name = ingredientName(text)
      const onList = name !== '' && known.some((entry) => entry.name === name)
      const words = ingredientWords(text)
      const similar = onList ? undefined : known.find((entry) => sharesWords(words, entry.words))
      return {
        key,
        group: group.label,
        text,
        selected: ticked.has(key) && !onList,
        onList,
        similarTo: similar?.text ?? null,
      }
    })
  )
}

/** The trimmed, non-empty texts of the selected rows, cut to what the list accepts */
export function selectedTexts(rows: ShoppingRow[]) {
  return rows
    .filter((row) => row.selected)
    .map((row) => row.text.trim().slice(0, SHOPPING_ITEM_MAX_LENGTH))
    .filter(Boolean)
}
