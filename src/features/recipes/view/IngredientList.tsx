import { useState } from 'react'
import { useTranslations } from 'use-intl'
import { useEditMode } from '@/app/providers/EditModeProvider'
import { Checkbox } from '@/components/ui/checkbox'
import { AddToShoppingList } from '@/features/recipes/components/AddToShoppingList'
import { ScaleDialog } from '@/features/recipes/components/ScaleDialog'
import { formatAmount } from '@/features/recipes/lib/scale-quantity'
import { ScaledText } from './ScaledText'
import type { GroupData } from '@shared/types'

type IngredientListProps = {
  groups: GroupData[]
  factor: number
  separator: ',' | '.'
  onFactorChange: (factor: number) => void
  scaleOpen: boolean
  onScaleOpenChange: (open: boolean) => void
}

export function IngredientList({
  groups,
  factor,
  separator,
  onFactorChange,
  scaleOpen,
  onScaleOpenChange,
}: IngredientListProps) {
  const t = useTranslations('RecipeView')
  const { editor } = useEditMode()
  const [checkedIngredients, setCheckedIngredients] = useState<Set<string>>(new Set())

  const handleIngredientCheckChange = (checked: boolean, key: string) => {
    setCheckedIngredients((prev) => {
      const newChecked = new Set(prev)
      if (checked) {
        newChecked.add(key)
      } else {
        newChecked.delete(key)
      }
      return newChecked
    })
  }

  const hasIngredients = groups.some((group) => group.items.length > 0)

  return (
    <div className="flex flex-col gap-1">
      {hasIngredients && (
        <div className="flex items-center justify-between mt-4">
          <h2 className="text-xl text-muted-foreground">{t('ingredients')}</h2>
          <div className="flex items-center gap-3">
            {factor !== 1 && (
              <button
                type="button"
                onClick={() => onFactorChange(1)}
                aria-label={t('resetAmounts')}
                title={t('resetAmounts')}
                className="text-primary text-sm font-medium px-1 animate-in fade-in-0 zoom-in-95 duration-150 motion-reduce:animate-none"
              >
                ×{formatAmount(factor, separator)}
              </button>
            )}
            {editor && (
              <AddToShoppingList
                groups={groups}
                factor={factor}
                separator={separator}
                ticked={checkedIngredients}
                onAdded={() => setCheckedIngredients(new Set())}
              />
            )}
          </div>
        </div>
      )}
      <ScaleDialog
        open={scaleOpen}
        onOpenChange={onScaleOpenChange}
        factor={factor}
        onApply={onFactorChange}
      />
      {groups.map((group, groupIndex) =>
        group.items.length === 0 ? null : (
          <div key={groupIndex} className="mb-4">
            {group.label && <h3 className="font-medium text-lg mb-2">{group.label}</h3>}
            <ul>
              {group.items.map((ingredient, itemIndex) => {
                const globalIndex = `${groupIndex}:${itemIndex}`
                return (
                  <li key={globalIndex} className="flex items-center space-x-2 text-md leading-6">
                    <Checkbox
                      id={`ingredient-${globalIndex}`}
                      checked={checkedIngredients.has(globalIndex)}
                      onCheckedChange={(checked) =>
                        handleIngredientCheckChange(checked as boolean, globalIndex)
                      }
                      className={
                        checkedIngredients.has(globalIndex)
                          ? 'data-[state=checked]:bg-muted-foreground data-[state=checked]:text-black border-muted-foreground'
                          : ''
                      }
                    />
                    <label
                      htmlFor={`ingredient-${globalIndex}`}
                      className={`py-1 ${checkedIngredients.has(globalIndex) ? 'text-muted-foreground line-through' : ''}`}
                    >
                      <ScaledText text={ingredient} factor={factor} separator={separator} />
                    </label>
                  </li>
                )
              })}
            </ul>
          </div>
        )
      )}
    </div>
  )
}
