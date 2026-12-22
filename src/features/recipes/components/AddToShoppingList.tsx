import { useState } from 'react'
import { ShoppingCart } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useTranslations } from 'use-intl'
import { myToast } from '@/components/feedback/toast'
import { IconButton } from '@/components/inputs/IconButton'
import {
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogClose,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from '@/components/layout/ResponsiveDialog'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import type { DecimalSeparator } from '@/features/recipes/lib/scale-quantity'
import {
  buildShoppingRows,
  selectedTexts,
  type ShoppingRow,
} from '@/features/recipes/lib/shopping-rows'
import {
  useShoppingList,
  useShoppingListMutations,
} from '@/features/shopping-list/use-shopping-list'
import { SHOPPING_ITEM_MAX_LENGTH, type GroupData } from '@shared/types'

type AddToShoppingListProps = {
  groups: GroupData[]
  factor: number
  separator: DecimalSeparator
  /** The ticked ingredient lines, as `groupIndex:itemIndex` keys */
  ticked: ReadonlySet<string>
  /** Called once the lines are on the list */
  onAdded: () => void
}

/** A button for the ingredients heading, shown while lines are ticked, and the sheet it opens */
export function AddToShoppingList({
  groups,
  factor,
  separator,
  ticked,
  onAdded,
}: AddToShoppingListProps) {
  const t = useTranslations('AddToShoppingList')
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const { addShoppingItems } = useShoppingListMutations()

  const handleAdd = async (texts: string[]) => {
    if (!(await addShoppingItems(texts))) {
      myToast({ message: t('failed') })
      return
    }
    setOpen(false)
    onAdded()
    myToast({
      message: t('added', { count: texts.length }),
      action: { label: t('viewList'), onClick: () => navigate('/shopping-list') },
    })
  }

  return (
    <>
      {ticked.size > 0 && (
        <IconButton
          icon={
            <>
              <ShoppingCart />
              <span aria-hidden className="font-medium">
                {ticked.size}
              </span>
            </>
          }
          tooltip={t('buttonLabel', { count: ticked.size })}
          iconSize="small"
          onClick={() => setOpen(true)}
          className="w-auto gap-1 px-1.5 animate-in fade-in-0 zoom-in-95 duration-150 motion-reduce:animate-none"
        />
      )}
      <ResponsiveDialog open={open} onOpenChange={setOpen}>
        {/* Only mounted while open, so the rows start from the current ticks and list every time */}
        {open && (
          <ReviewSheet
            groups={groups}
            factor={factor}
            separator={separator}
            ticked={ticked}
            onAdd={handleAdd}
          />
        )}
      </ResponsiveDialog>
    </>
  )
}

function ReviewSheet({
  groups,
  factor,
  separator,
  ticked,
  onAdd,
}: Omit<AddToShoppingListProps, 'onAdded'> & { onAdd: (texts: string[]) => Promise<void> }) {
  const t = useTranslations('AddToShoppingList')
  const { shoppingList, loaded, failed } = useShoppingList()

  return (
    <ResponsiveDialogContent className="sm:max-w-md">
      <ResponsiveDialogHeader>
        <ResponsiveDialogTitle>{t('title')}</ResponsiveDialogTitle>
        <ResponsiveDialogDescription>{t('description')}</ResponsiveDialogDescription>
      </ResponsiveDialogHeader>
      <ResponsiveDialogBody>
        {loaded ? (
          <ReviewForm
            initialRows={buildShoppingRows(groups, factor, separator, ticked, shoppingList)}
            onAdd={onAdd}
          />
        ) : (
          <p className="py-3 text-sm text-muted-foreground">
            {failed ? t('listUnavailable') : t('loading')}
          </p>
        )}
      </ResponsiveDialogBody>
    </ResponsiveDialogContent>
  )
}

function ReviewForm({
  initialRows,
  onAdd,
}: {
  initialRows: ShoppingRow[]
  onAdd: (texts: string[]) => Promise<void>
}) {
  const t = useTranslations('AddToShoppingList')
  const [rows, setRows] = useState(initialRows)
  const [adding, setAdding] = useState(false)
  const texts = selectedTexts(rows)

  const update = (key: string, patch: Partial<ShoppingRow>) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)))

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (texts.length === 0 || adding) return
    setAdding(true)
    await onAdd(texts)
    setAdding(false)
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-3 py-3">
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setRows((current) => current.map((row) => ({ ...row, selected: true })))}
        >
          {t('selectAll')}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            setRows((current) => current.map((row) => ({ ...row, selected: !row.selected })))
          }
        >
          {t('invert')}
        </Button>
      </div>
      <ul className="grid gap-2">
        {rows.map((row, index) => (
          <li key={row.key}>
            {row.group && row.key.split(':')[0] !== rows[index - 1]?.key.split(':')[0] && (
              <h3 className="font-medium mt-1 mb-2">{row.group}</h3>
            )}
            <div className="flex items-center gap-2">
              <Checkbox
                checked={row.selected}
                onCheckedChange={(checked) => update(row.key, { selected: checked === true })}
                aria-label={t('addLine', { text: row.text })}
              />
              <Input
                value={row.text}
                onChange={(event) => update(row.key, { text: event.target.value })}
                maxLength={SHOPPING_ITEM_MAX_LENGTH}
                autoComplete="off"
                aria-label={t('editLine')}
              />
            </div>
            {(row.onList || row.similarTo) && (
              <p className="ml-6 mt-1 text-xs text-muted-foreground">
                {row.onList ? t('alreadyOnList') : t('similarTo', { text: row.similarTo ?? '' })}
              </p>
            )}
          </li>
        ))}
      </ul>
      <div className="flex justify-end gap-3">
        <ResponsiveDialogClose asChild>
          <Button type="button" variant="outline">
            {t('cancel')}
          </Button>
        </ResponsiveDialogClose>
        <Button type="submit" disabled={texts.length === 0 || adding}>
          {t('add', { count: texts.length })}
        </Button>
      </div>
    </form>
  )
}
