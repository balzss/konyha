import { Link } from 'react-router-dom'
import { useTranslations } from 'use-intl'
import { Users, Timer } from 'lucide-react'
import { Highlight } from '@/components/layout/Highlight'
import { Badge } from '@/components/ui/badge'
import { RecipeGuestBadge } from '@/features/recipes/components/RecipeGuestBadge'
import { RecipeStatusBadge } from '@/features/recipes/components/RecipeStatusBadge'
import { useFormatTotalTime } from '@/features/recipes/hooks/use-format-total-time'
import { formatAmount, scaleEquation } from '@/features/recipes/lib/scale-quantity'
import type { ReactNode } from 'react'
import { useIsRecipeOwner } from '@/features/recipes/hooks/use-is-recipe-owner'
import { usePageOwner } from '@/hooks/use-page-owner'
import { getUserUrl } from '@/lib/urls'
import type { Recipe } from '@shared/types'

type RecipeHeaderProps = {
  recipe: Recipe
  factor: number
  separator: ',' | '.'
  /** Opens the dialog that scales the amounts */
  onOpenScale: () => void
  /** Lets the page watch when the title scrolls out of view */
  titleRef: (element: HTMLHeadingElement | null) => void
}

export function RecipeHeader({
  recipe,
  factor,
  separator,
  onOpenScale,
  titleRef,
}: RecipeHeaderProps) {
  const t = useTranslations('RecipeView')
  const { handle, showOwner } = usePageOwner()
  const isOwner = useIsRecipeOwner(recipe)
  const formatTotalTime = useFormatTotalTime()
  const scaled = factor !== 1

  // "1.5 × 4 = 6 servings". A yield without a leading amount can't be multiplied, so it only gets the factor.
  let yieldText: ReactNode = recipe.yield
  if (scaled) {
    const equation = recipe.yield ? scaleEquation(recipe.yield, factor, separator) : null
    const factorText = formatAmount(factor, separator)
    yieldText = equation ? (
      <>
        {equation.factor} × {equation.original} ={' '}
        <span className="text-primary">{equation.amount}</span>
        {equation.rest}
      </>
    ) : (
      <>
        <span className="text-primary">{factorText} ×</span> {recipe.yield}
      </>
    )
  }

  return (
    <div className="flex flex-col gap-1">
      <h1 ref={titleRef} className="font-bold text-3xl md:text-4xl">
        <Highlight
          text={recipe.title}
          after={<RecipeStatusBadge status={recipe.status} variant="icon" className="ml-3" />}
        />
      </h1>
      {showOwner && recipe.owner && !isOwner && (
        <p className="text-muted-foreground">
          {t('by')}{' '}
          <Link to={getUserUrl(recipe.owner.handle)} className="hover:underline">
            {recipe.owner.displayName || recipe.owner.handle}
          </Link>
        </p>
      )}
      <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1">
        {(recipe.yield || scaled) && (
          <button
            type="button"
            onClick={onOpenScale}
            aria-label={
              recipe.yield ? `${t('adjustAmounts')}: ${recipe.yield}` : t('adjustAmounts')
            }
            className="flex gap-1 items-center transition-colors hover:text-foreground"
          >
            <Users size="1rem" /> <span>{yieldText}</span>
          </button>
        )}
        {formatTotalTime(recipe.totalTime) && (
          <div className="flex gap-1 items-center">
            <Timer size="1rem" /> {formatTotalTime(recipe.totalTime)}
          </div>
        )}
        <RecipeGuestBadge guestName={recipe.guestName} />
      </div>
      {recipe.tags.length > 0 && (
        <div className="flex gap-3 flex-wrap mt-3">
          {recipe.tags.map(({ id, displayName }) => (
            <Badge key={id} className="cursor-pointer">
              <Link to={`${getUserUrl(recipe.owner?.handle ?? handle)}?tag=${id}`}>
                {displayName}
              </Link>
            </Badge>
          ))}
        </div>
      )}
    </div>
  )
}
