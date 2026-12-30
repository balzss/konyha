import { memo } from 'react'
import { useTranslations } from 'use-intl'
import { usePageOwner } from '@/hooks/use-page-owner'
import { getUserUrl } from '@/lib/urls'
import { cn } from '@/lib/utils'
import { Link } from 'react-router-dom'
import { Circle, CircleCheckBig, Timer } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { IconButton } from '@/components/inputs/IconButton'
import { RecipeCardActions } from './RecipeCardActions'
import { Highlight } from '@/components/layout/Highlight'
import { RecipeGuestBadge } from './RecipeGuestBadge'
import { RecipeStatusBadge } from './RecipeStatusBadge'
import type { Recipe, Tag } from '@shared/types'
import type { ContentMatch } from '@/features/recipes/lib/search'
import { useLongPress } from '@/hooks/use-long-press'
import { useFormatTotalTime } from '@/features/recipes/hooks/use-format-total-time'
import { getRecipeViewUrl } from '@/lib/urls'

type RecipeCardProps = {
  tags: Tag[]
  isSelected?: boolean
  selectionMode?: boolean
  /** Takes the recipe id, so the list can pass one stable function to every card */
  onSelect?: (id: string, isSelected: boolean) => void
  archivedMode?: boolean
  recipeData: Recipe
  highlight?: string
  /** The ingredients, steps and notes that made this recipe match the search */
  contentMatches?: ContentMatch[]
}

// Memoized so a keystroke in the search box or a change to another card's selection doesn't re-render every card
export const RecipeCard = memo(function RecipeCard({
  tags,
  isSelected = false,
  selectionMode = false,
  onSelect,
  archivedMode = false,
  recipeData,
  highlight,
  contentMatches,
}: RecipeCardProps) {
  const t = useTranslations('RecipeCard')
  const formatTotalTime = useFormatTotalTime()
  const { handle } = usePageOwner()
  const { title, totalTime, id, status, guestName } = recipeData
  const inDevelopment = status === 'development'
  // Drafts are dimmed, apart from the search match and the controls
  const draftDim = inDevelopment && 'opacity-75'
  const totalTimeLabel = formatTotalTime(totalTime)
  const { bind: longPressBind, wasLongPress } = useLongPress(
    () => {
      onSelect?.(id, !isSelected)
    },
    // Visitors who can't select keep the browser's own long-press menu on the link
    { enabled: !!onSelect && !selectionMode }
  )

  const headerContent = (
    <>
      <CardTitle className={cn('leading-snug', onSelect && 'pr-8')}>
        <h3>
          <span className={cn(draftDim)}>
            <Highlight
              text={title}
              term={highlight}
              after={<RecipeStatusBadge status={status} variant="icon" className="ml-2" />}
            />
          </span>
        </h3>
      </CardTitle>
      {(totalTimeLabel || guestName) && (
        <CardDescription
          className={cn(
            'flex flex-wrap items-center gap-x-3 gap-y-1 select-none sm:select-text',
            draftDim
          )}
        >
          {totalTimeLabel && (
            <div className="flex gap-1 items-center whitespace-nowrap">
              <Timer size="1rem" /> {totalTimeLabel}
            </div>
          )}
          <RecipeGuestBadge guestName={guestName} />
        </CardDescription>
      )}
      {contentMatches && contentMatches.length > 0 && (
        <div className="flex flex-col gap-2">
          {contentMatches.map((match, idx) => (
            <p key={idx} className="line-clamp-2 text-sm text-muted-foreground">
              <span className="font-medium">{t(`match_${match.kind}`)}: </span>
              <Highlight text={match.text} term={highlight} />
            </p>
          ))}
        </div>
      )}
    </>
  )

  return (
    <Card
      // The card itself isn't a tab stop: keyboard focus on its link rings the whole card.
      // `group/card` lets the select button and the actions show on hover and keyboard focus.
      className={cn(
        'group/card relative flex h-full flex-col gap-3 p-3 sm:p-4 transition-colors duration-150',
        'has-[[data-recipe-link]:focus-visible]:ring-2 has-[[data-recipe-link]:focus-visible]:ring-primary has-[[data-recipe-link]:focus-visible]:ring-offset-2 has-[[data-recipe-link]:focus-visible]:ring-offset-background',
        inDevelopment ? 'border-transparent' : isSelected && 'border-primary',
        selectionMode && 'cursor-pointer select-none'
      )}
      onClick={selectionMode ? () => onSelect?.(id, !isSelected) : undefined}
      {...longPressBind}
      role="article"
      aria-label={t('recipeLabel', { title })}
    >
      {inDevelopment && (
        // CSS dashed borders can't set the gap, so the border is drawn as an SVG stroke
        <svg
          aria-hidden
          className="pointer-events-none absolute -inset-px h-[calc(100%+2px)] w-[calc(100%+2px)]"
        >
          <rect
            x="0.5"
            y="0.5"
            // CSS `rx` follows the card's rounded-lg radius. The attribute is the fallback where it isn't supported.
            rx="8"
            strokeDasharray="6 5"
            className={cn(
              'fill-none [rx:var(--radius)]',
              isSelected ? 'stroke-primary' : 'stroke-border'
            )}
            style={{ width: 'calc(100% - 1px)', height: 'calc(100% - 1px)' }}
          />
        </svg>
      )}
      <CardHeader className="p-0">
        {selectionMode ? (
          <div className="flex flex-col gap-1">{headerContent}</div>
        ) : (
          <Link
            to={getRecipeViewUrl(id)}
            viewTransition
            data-recipe-link
            className="flex flex-col gap-1 focus-visible:outline-none"
            onClick={(e) => {
              if (wasLongPress()) {
                e.preventDefault()
                e.stopPropagation()
                return
              }
            }}
          >
            {headerContent}
          </Link>
        )}
      </CardHeader>
      {/* Outside the link, since a button can't sit inside one. The card is the positioned parent. */}
      {onSelect && (
        <div
          className={cn(
            'flex absolute top-2 right-2 transition-all duration-100 ease-in-out',
            selectionMode
              ? 'opacity-100'
              : // Shows on hover or keyboard focus. Touch devices can't hover, and a long press enters selection mode there.
                'opacity-0 pointer-events-none [@media(hover:hover)]:group-hover/card:opacity-100 [@media(hover:hover)]:group-hover/card:pointer-events-auto group-has-[:focus-visible]/card:opacity-100 group-has-[:focus-visible]/card:pointer-events-auto',
            // Out of the way while the card's menu is open
            'group-has-[[aria-expanded=true]]/card:!opacity-0 group-has-[[aria-expanded=true]]/card:!pointer-events-none'
          )}
        >
          <IconButton
            icon={isSelected ? <CircleCheckBig /> : <Circle />}
            tooltip={isSelected ? t('unselect') : t('select')}
            className={cn('h-8 w-8', isSelected && 'text-primary hover:text-primary')}
            onClick={(e) => {
              // Keeps the card's own selection-mode click from toggling it straight back
              e.stopPropagation()
              onSelect(id, !isSelected)
            }}
          />
        </div>
      )}
      <CardFooter className="mt-auto flex-col items-stretch gap-3 p-0 sm:flex-row sm:flex-wrap sm:items-end">
        {/* Tags and actions share a row from sm up and stack on phones. Each tag line is as tall
            as an action button (28 px, so 3 px above and below the 22 px tag), which keeps their
            centres on one line even when the tags wrap. */}
        {tags.length > 0 && (
          <div className={cn('flex flex-wrap gap-x-2 gap-y-0.5', draftDim)}>
            {tags.map((tag) => (
              <Badge
                key={tag.id}
                className={cn('my-[3px]', !archivedMode && !selectionMode && 'cursor-pointer')}
                variant={archivedMode ? 'outline' : 'default'}
              >
                {archivedMode || selectionMode ? (
                  tag.displayName
                ) : (
                  <Link to={`${getUserUrl(handle)}?tag=${tag.id}`}>{tag.displayName}</Link>
                )}
              </Badge>
            ))}
          </div>
        )}
        <div
          className={cn(
            'ml-auto flex gap-2 [&_a]:h-7 [&_a]:w-7 [&_button]:h-7 [&_button]:w-7 transition-all duration-100 ease-in-out',
            // Hidden until hover or keyboard focus on devices that can hover. Touch devices always show them.
            '[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:pointer-events-none',
            'group-hover/card:opacity-100 group-hover/card:pointer-events-auto',
            'group-has-[:focus-visible]/card:opacity-100 group-has-[:focus-visible]/card:pointer-events-auto',
            // The menu and the share dialog are portaled out of the card, so their open trigger keeps the actions up
            'group-has-[[aria-expanded=true]]/card:opacity-100 group-has-[[aria-expanded=true]]/card:pointer-events-auto',
            selectionMode && 'invisible'
          )}
        >
          <RecipeCardActions
            recipeData={recipeData}
            archivedMode={archivedMode}
            onSelect={onSelect && (() => onSelect(id, true))}
          />
        </div>
      </CardFooter>
    </Card>
  )
})
