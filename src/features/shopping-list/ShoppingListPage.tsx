import { useState, useEffect, useCallback, useRef } from 'react'
import { useTranslations } from 'use-intl'
import { motion, AnimatePresence } from 'motion/react'
import { MoreVertical, Trash2, RotateCcw, CheckCheck, CloudOff } from 'lucide-react'
import { PageShell } from '@/app/layout/PageShell'
import { PageLayout } from '@/components/layout/PageLayout'
import { IconButton } from '@/components/inputs/IconButton'
import { EditorOnly } from '@/components/layout/EditorOnly'
import { SortableList } from '@/components/inputs/SortableList'
import { CheckedItemsList } from './CheckedItemsList'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useShoppingList, useShoppingListMutations } from './use-shopping-list'
import { SHOPPING_ITEM_MAX_LENGTH, type ShoppingListItem } from '@shared/types'
import { usePageTitle } from '@/hooks/use-page-title'

export default function ShoppingListPage() {
  const t = useTranslations('ShoppingListPage')
  usePageTitle(t('title'))
  const { shoppingList, loaded, loading, failed } = useShoppingList({ poll: true })
  const { saveShoppingList, unsynced } = useShoppingListMutations()

  // Track unchecked and checked items separately
  const [uncheckedItems, setUncheckedItems] = useState<string[]>([])
  const [checkedItems, setCheckedItems] = useState<string[]>([])

  // The list as last loaded or saved, so a save that changes nothing can be skipped
  const lastSaved = useRef('')
  // Text typed into a row that hasn't been saved yet. Newer data from the server must not replace it.
  const hasUnsavedTyping = useRef(false)

  // Update items when data loads from the database
  useEffect(() => {
    if (loaded && !hasUnsavedTyping.current) {
      const json = JSON.stringify(shoppingList)
      // This is the list we just saved. The rows on screen already match it, apart from empty
      // rows that aren't stored, and rebuilding from it would drop the row being typed into.
      if (json === lastSaved.current) return
      lastSaved.current = json
      const unchecked: string[] = []
      const checked: string[] = []

      shoppingList.forEach((item) => {
        if (item.checked) {
          checked.push(item.text)
        } else {
          unchecked.push(item.text)
        }
      })

      setUncheckedItems(unchecked)
      setCheckedItems(checked)
    }
  }, [shoppingList, loaded])

  const saveToDatabase = useCallback(
    (unchecked: string[], checked: string[]) => {
      // Never save before the server's list has loaded: it would replace that list
      if (!loaded) return
      hasUnsavedTyping.current = false
      // A row that is still empty is only a place to type, so it isn't stored
      const filled = (text: string) => text.trim() !== ''
      const newShoppingList: ShoppingListItem[] = [
        ...unchecked.filter(filled).map((text) => ({ text, checked: false })),
        ...checked.filter(filled).map((text) => ({ text, checked: true })),
      ]
      const json = JSON.stringify(newShoppingList)
      if (json === lastSaved.current) return
      lastSaved.current = json
      saveShoppingList(newShoppingList)
    },
    [loaded, saveShoppingList]
  )

  // Handle unchecked items change from SortableList (typing, reorder, add, remove)
  // Saves immediately on structural changes (add, remove, reorder), not on typing
  const handleUncheckedItemsChange = useCallback(
    (newItems: string[]) => {
      const isTyping =
        newItems.length === uncheckedItems.length &&
        newItems.filter((item, i) => item !== uncheckedItems[i]).length === 1
      setUncheckedItems(newItems)
      if (isTyping) {
        hasUnsavedTyping.current = true
      } else {
        saveToDatabase(newItems, checkedItems)
      }
    },
    [uncheckedItems, checkedItems, saveToDatabase]
  )

  // Save when user finishes editing an item (blur)
  const handleUncheckedItemsBlur = useCallback(
    (newItems: string[]) => {
      setUncheckedItems(newItems)
      saveToDatabase(newItems, checkedItems)
    },
    [checkedItems, saveToDatabase]
  )

  // Handle checking an item (move from unchecked to checked)
  const handleItemChecked = useCallback(
    (index: number) => {
      const item = uncheckedItems[index]
      if (item === undefined) return
      const newUncheckedItems = uncheckedItems.filter((_, i) => i !== index)
      // Checking an empty row just drops it
      const newCheckedItems = item.trim() === '' ? checkedItems : [item, ...checkedItems]

      setUncheckedItems(newUncheckedItems)
      setCheckedItems(newCheckedItems)
      saveToDatabase(newUncheckedItems, newCheckedItems)
    },
    [uncheckedItems, checkedItems, saveToDatabase]
  )

  // Save typed text before the page goes away, since the row may never lose focus
  useEffect(() => {
    const flush = () => {
      if (hasUnsavedTyping.current) saveToDatabase(uncheckedItems, checkedItems)
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [uncheckedItems, checkedItems, saveToDatabase])

  // Handle unchecking an item (move from checked to unchecked)
  const handleItemUnchecked = useCallback(
    (index: number) => {
      const item = checkedItems[index]
      if (item === undefined) return
      const newCheckedItems = checkedItems.filter((_, i) => i !== index)
      const newUncheckedItems = [...uncheckedItems, item]

      setCheckedItems(newCheckedItems)
      setUncheckedItems(newUncheckedItems)
      saveToDatabase(newUncheckedItems, newCheckedItems)
    },
    [checkedItems, uncheckedItems, saveToDatabase]
  )

  // Handle removing a checked item completely
  const handleCheckedItemRemoved = useCallback(
    (index: number) => {
      const newCheckedItems = checkedItems.filter((_, i) => i !== index)
      setCheckedItems(newCheckedItems)
      saveToDatabase(uncheckedItems, newCheckedItems)
    },
    [checkedItems, uncheckedItems, saveToDatabase]
  )

  // Handle clearing the entire list
  const handleClearList = useCallback(() => {
    setUncheckedItems([])
    setCheckedItems([])
    saveToDatabase([], [])
  }, [saveToDatabase])

  // Handle unchecking all items (move all checked items to unchecked)
  const handleUncheckAll = useCallback(() => {
    const allItems = [...uncheckedItems, ...checkedItems]
    setUncheckedItems(allItems)
    setCheckedItems([])
    saveToDatabase(allItems, [])
  }, [uncheckedItems, checkedItems, saveToDatabase])

  // Handle removing all checked items
  const handleRemoveChecked = useCallback(() => {
    setCheckedItems([])
    saveToDatabase(uncheckedItems, [])
  }, [uncheckedItems, saveToDatabase])

  const shoppingListContent = (
    <PageShell
      sidebarPath="/shopping-list"
      topBarContent={
        <div className="flex items-center gap-2 justify-between w-full">
          <div className="flex items-center gap-3 mr-4">
            <span className="font-bold">{t('title')}</span>
            {unsynced && (
              <span className="flex items-center gap-1 text-sm text-muted-foreground">
                <CloudOff className="h-4 w-4" />
                {t('notSynced')}
              </span>
            )}
          </div>
          {loaded && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <IconButton icon={<MoreVertical />} tooltip={t('moreOptions')} variant="ghost" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={handleClearList} disabled={shoppingList.length === 0}>
                  <Trash2 className="mr-2 h-4 w-4" />
                  {t('clearList')}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleUncheckAll} disabled={checkedItems.length === 0}>
                  <RotateCcw className="mr-2 h-4 w-4" />
                  {t('uncheckAll')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={handleRemoveChecked}
                  disabled={checkedItems.length === 0}
                >
                  <CheckCheck className="mr-2 h-4 w-4" />
                  {t('removeChecked')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      }
    >
      <PageLayout loading={loading}>
        {failed && <p className="text-muted-foreground">{t('loadFailed')}</p>}
        {loaded && (
          <div className="space-y-4">
            <SortableList
              addItemLabel={t('addItem')}
              items={uncheckedItems}
              onItemsChange={handleUncheckedItemsChange}
              onItemBlur={handleUncheckedItemsBlur}
              removeEmptyOnBlur
              showCheckboxes={true}
              maxLength={SHOPPING_ITEM_MAX_LENGTH}
              onItemChecked={handleItemChecked}
            />

            <AnimatePresence initial={false}>
              {checkedItems.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.15, ease: 'easeOut' }}
                  className="overflow-hidden"
                >
                  <CheckedItemsList
                    items={checkedItems}
                    onItemUnchecked={handleItemUnchecked}
                    onItemRemoved={handleCheckedItemRemoved}
                    onClearAll={handleRemoveChecked}
                    checkedItemsLabel={t('checkedItems')}
                    removeItemTooltip={t('removeItem')}
                    clearAllLabel={t('clearChecked')}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </PageLayout>
    </PageShell>
  )

  return <EditorOnly>{shoppingListContent}</EditorOnly>
}
