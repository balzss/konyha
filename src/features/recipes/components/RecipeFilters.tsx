import { useTranslations } from 'use-intl'
import { MoreHorizontal } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Label } from '@/components/ui/label'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { IconButton } from '@/components/inputs/IconButton'
import { TagEditor } from '@/features/tags/TagEditor'
import { useRecipes } from '@/features/recipes/hooks/use-recipes'
import { usePageOwner } from '@/hooks/use-page-owner'
import { useViewPreferences } from '@/hooks/use-view-preferences'
import {
  EXTRA_STATUS_FILTERS,
  filtersActive,
  isExtraStatusFilter,
  matchesStatusFilter,
  type StatusFilter,
} from '@/lib/view-preferences'
import { cn } from '@/lib/utils'
import type { Tag } from '@shared/types'

// The filters people use day to day sit on the row. The rest are in the menu beside it.
const MAIN_STATUS_FILTERS: StatusFilter[] = ['all', 'ready', 'development']

const STATUS_LABEL_KEYS = {
  all: 'statusAll',
  ready: 'status_ready',
  development: 'status_development',
  ready_public: 'status_ready_public',
  ready_private: 'status_ready_private',
  contributed: 'status_contributed',
} as const satisfies Record<StatusFilter, string>

const STATUS_ITEM_CLASS =
  'h-auto min-h-8 shrink-0 whitespace-nowrap border px-3 py-1 leading-tight text-muted-foreground hover:bg-transparent hover:text-foreground data-[state=on]:bg-accent/50 data-[state=on]:text-foreground data-[state=on]:hover:bg-accent/50'

const COLLAPSED = { opacity: 0, height: 0 }
const EXPANDED = { opacity: 1, height: 'auto' }
const COLLAPSE_TRANSITION = { duration: 0.15, ease: 'easeOut' } as const

type RecipeFiltersProps = {
  tags: Tag[]
  /** Whether the URL has a tag filter, which shows the tag row. */
  showTags: boolean
  onTagChange: (tags: Tag[]) => void
  searching: boolean
  /** How many recipes the list shows with the filters applied. */
  shownCount: number
  layout: 'list' | 'grid'
}

/** The status and tag filters of a recipe list, in one outlined card. */
export function RecipeFilters({
  tags,
  showTags,
  onTagChange,
  searching,
  shownCount,
  layout,
}: RecipeFiltersProps) {
  const t = useTranslations('RecipeFilters')
  const tHome = useTranslations('HomePage')
  const { status, update } = useViewPreferences()
  const { isOwn } = usePageOwner()
  const { recipes } = useRecipes({ archived: false })

  if (!isOwn && !showTags) return null

  const counts = Object.fromEntries(
    Object.keys(STATUS_LABEL_KEYS).map((filter) => [
      filter,
      recipes.filter((recipe) => matchesStatusFilter(recipe, filter as StatusFilter)).length,
    ])
  ) as Record<StatusFilter, number>
  const active = filtersActive(isOwn ? status : 'all', showTags)
  // An extra status gets its own selected item on the row, so the current filter is never hidden in the menu
  const rowFilters = isExtraStatusFilter(status)
    ? [...MAIN_STATUS_FILTERS, status]
    : MAIN_STATUS_FILTERS

  const clearFilters = () => {
    update({ status: 'all' })
    onTagChange([])
  }

  return (
    <div className={cn('m-auto w-full p-3 pb-0', layout === 'list' ? 'max-w-2xl' : 'max-w-7xl')}>
      <Card className="p-3 sm:p-4">
        <div className={cn('transition-opacity', searching && 'opacity-60')}>
          {isOwn && (
            <div className="flex flex-col gap-2">
              <Label id="statusFilterLabel">{t('show')}</Label>
              <div className="flex items-center gap-2">
                <ToggleGroup
                  type="single"
                  size="sm"
                  aria-labelledby="statusFilterLabel"
                  className="min-w-0 justify-start gap-2 overflow-x-auto"
                  value={status}
                  onValueChange={(newStatus: StatusFilter | '') => {
                    // Pressing the selected item again clears an extra filter and does nothing on the row
                    if (newStatus) update({ status: newStatus })
                    else if (isExtraStatusFilter(status)) update({ status: 'all' })
                  }}
                >
                  {rowFilters.map((value) => (
                    <ToggleGroupItem key={value} value={value} className={STATUS_ITEM_CLASS}>
                      {t(STATUS_LABEL_KEYS[value])}
                      <span className="ml-1 text-xs tabular-nums opacity-60">{counts[value]}</span>
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <span className="shrink-0">
                      <IconButton
                        iconSize="normal"
                        variant="ghost"
                        icon={<MoreHorizontal />}
                        tooltip={t('moreFilters')}
                      />
                    </span>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuRadioGroup
                      value={status}
                      onValueChange={(newStatus) => update({ status: newStatus as StatusFilter })}
                    >
                      {EXTRA_STATUS_FILTERS.map((value) => (
                        <DropdownMenuRadioItem key={value} value={value} className="gap-2">
                          {t(STATUS_LABEL_KEYS[value])}
                          <span className="ml-auto pl-4 text-xs tabular-nums opacity-60">
                            {counts[value]}
                          </span>
                        </DropdownMenuRadioItem>
                      ))}
                    </DropdownMenuRadioGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          )}
          <AnimatePresence initial={false}>
            {showTags && (
              <motion.div
                key="tags"
                initial={COLLAPSED}
                animate={EXPANDED}
                exit={COLLAPSED}
                transition={COLLAPSE_TRANSITION}
                className="overflow-hidden"
              >
                <TagEditor
                  label={t('tags')}
                  buttonLabel={tHome('selectTag')}
                  tags={tags}
                  onTagChange={onTagChange}
                  className={cn(isOwn && 'mt-3')}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <AnimatePresence initial={false}>
          {active && (
            <motion.div
              key="footer"
              initial={COLLAPSED}
              animate={EXPANDED}
              exit={COLLAPSED}
              transition={COLLAPSE_TRANSITION}
              className="overflow-hidden"
            >
              <div className="mt-3 flex items-center justify-between gap-3 border-t pt-3 text-sm text-muted-foreground">
                <span>
                  {searching
                    ? tHome('searchingAll')
                    : t('shownOf', { shown: shownCount, total: counts.all })}
                </span>
                <Button variant="ghost" size="sm" className="shrink-0" onClick={clearFilters}>
                  {t('clearFilters')}
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>
    </div>
  )
}
