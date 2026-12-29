import { useState } from 'react'
import { useTranslations } from 'use-intl'
import { AnimatePresence, motion } from 'motion/react'
import { SlidersHorizontal, Search, X, MoreVertical } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Slider } from '@/components/ui/slider'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Label } from '@/components/ui/label'
import { TextInput } from '@/components/inputs/TextInput'
import { IconButton } from '@/components/inputs/IconButton'
import { useViewPreferences } from '@/hooks/use-view-preferences'
import { useRecipes } from '@/features/recipes/hooks/use-recipes'
import { usePageOwner } from '@/hooks/use-page-owner'
import {
  DEFAULT_VIEW_PREFERENCES,
  GRID_COLS_RANGE,
  matchesStatusFilter,
  type StatusFilter,
} from '@/lib/view-preferences'
import { cn } from '@/lib/utils'
import { type SortOption } from '@shared/types'

// The filters people use day to day, three to a row.
const MAIN_STATUS_FILTERS: StatusFilter[] = ['all', 'ready', 'development']
// Who can see a ready recipe is a rarer question, so these sit below, smaller.
const VISIBILITY_STATUS_FILTERS: StatusFilter[] = ['ready_public', 'ready_private']
// Recipes someone else sent, or the owner credited to someone, get a row of their own.
const CONTRIBUTED_STATUS_FILTER: StatusFilter = 'contributed'

const STATUS_LABEL_KEYS = {
  all: 'statusAll',
  ready: 'status_ready',
  development: 'status_development',
  ready_public: 'status_ready_public',
  ready_private: 'status_ready_private',
  contributed: 'status_contributed',
} as const satisfies Record<StatusFilter, string>

const STATUS_ITEM_CLASS =
  'h-auto min-h-8 whitespace-normal border py-1 text-center leading-tight text-muted-foreground hover:bg-transparent hover:text-foreground data-[state=on]:bg-accent/50 data-[state=on]:text-foreground data-[state=on]:hover:bg-accent/50'

type DisplayOptionSection = 'status' | 'sort'

const ALL_DISPLAY_OPTION_SECTIONS: DisplayOptionSection[] = ['status', 'sort']

function DisplayOptionsMenu({ sections = ALL_DISPLAY_OPTION_SECTIONS }: DisplayOptionsMenuProps) {
  const t = useTranslations('TopBar')
  const { sort, layout, gridCols, status, update } = useViewPreferences()
  const { isOwn } = usePageOwner()
  const { recipes } = useRecipes({ archived: false })
  const showStatus = isOwn && sections.includes('status')
  const showSort = sections.includes('sort')
  const statusFilterActive = showStatus && status !== DEFAULT_VIEW_PREFERENCES.status
  const counts = Object.fromEntries(
    Object.keys(STATUS_LABEL_KEYS).map((filter) => [
      filter,
      recipes.filter((recipe) => matchesStatusFilter(recipe, filter as StatusFilter)).length,
    ])
  ) as Record<StatusFilter, number>
  const [open, setOpen] = useState<boolean>(false)

  return (
    <Popover modal open={open} onOpenChange={(newValue) => setOpen(newValue)}>
      <PopoverTrigger asChild>
        <span>
          <IconButton
            iconSize="normal"
            variant="ghost"
            icon={<SlidersHorizontal />}
            tooltip={t('filterAndViewOptions')}
            isActive={open}
            showDot={statusFilterActive}
            aria-label={
              statusFilterActive ? t('filterAndViewOptionsActive') : t('filterAndViewOptions')
            }
          />
        </span>
      </PopoverTrigger>
      <PopoverContent className="mx-2 flex w-96 max-w-[calc(100vw-1rem)] flex-col gap-4">
        {showStatus && (
          <div className="flex flex-col gap-2">
            <Label id="statusLabel">{t('showRecipes')}</Label>
            <ToggleGroup
              type="single"
              size="sm"
              aria-labelledby="statusLabel"
              className="grid w-full grid-cols-6 gap-2"
              value={status}
              onValueChange={(newStatus: StatusFilter | '') => {
                if (!newStatus) return
                update({ status: newStatus })
                setOpen(false)
              }}
            >
              {MAIN_STATUS_FILTERS.map((value) => (
                <ToggleGroupItem
                  key={value}
                  value={value}
                  className={cn(STATUS_ITEM_CLASS, 'col-span-2 px-1')}
                >
                  {t(STATUS_LABEL_KEYS[value])}
                  <span className="ml-0.5 text-xs tabular-nums opacity-60">{counts[value]}</span>
                </ToggleGroupItem>
              ))}
              {VISIBILITY_STATUS_FILTERS.map((value) => (
                <ToggleGroupItem
                  key={value}
                  value={value}
                  className={cn(STATUS_ITEM_CLASS, 'col-span-3 text-xs')}
                >
                  {t(STATUS_LABEL_KEYS[value])}
                  <span className="ml-0.5 tabular-nums opacity-60">{counts[value]}</span>
                </ToggleGroupItem>
              ))}
              <ToggleGroupItem
                value={CONTRIBUTED_STATUS_FILTER}
                className={cn(STATUS_ITEM_CLASS, 'col-span-6 text-xs')}
              >
                {t(STATUS_LABEL_KEYS[CONTRIBUTED_STATUS_FILTER])}
                <span className="ml-0.5 tabular-nums opacity-60">
                  {counts[CONTRIBUTED_STATUS_FILTER]}
                </span>
              </ToggleGroupItem>
            </ToggleGroup>
          </div>
        )}
        {showSort && (
          <div className="flex items-center justify-between">
            <Label htmlFor="sortSelect">{t('sortBy')}</Label>
            <Select
              onValueChange={(newSort: SortOption) => {
                update({ sort: newSort })
                setOpen(false)
              }}
              value={sort}
            >
              <SelectTrigger className="w-[180px]" id="sortSelect">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="random">{t('random')}</SelectItem>
                <SelectItem value="title-asc">{t('titleAsc')}</SelectItem>
                <SelectItem value="title-desc">{t('titleDesc')}</SelectItem>
                <SelectItem value="updated-asc">{t('updatedAsc')}</SelectItem>
                <SelectItem value="updated-desc">{t('updatedDesc')}</SelectItem>
                <SelectItem value="time-asc">{t('timeAsc')}</SelectItem>
                <SelectItem value="time-desc">{t('timeDesc')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
        <div className="flex items-center justify-between">
          <Label htmlFor="layoutSelect">{t('layout')}</Label>
          <Select
            onValueChange={(newLayout: 'list' | 'grid') => update({ layout: newLayout })}
            value={layout}
          >
            <SelectTrigger className="w-[180px]" id="layoutSelect">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="list">{t('list')}</SelectItem>
              <SelectItem value="grid">{t('grid')}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <AnimatePresence initial={false}>
          {layout === 'grid' && (
            <motion.div
              key="grid-cols"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.15, ease: 'easeOut' }}
              className="overflow-hidden"
            >
              <div className="flex items-center justify-between h-10">
                <Label htmlFor="layoutSelect">{t('maxCols', { cols: gridCols })}</Label>
                <Slider
                  value={[gridCols - GRID_COLS_RANGE.min]}
                  max={GRID_COLS_RANGE.max - GRID_COLS_RANGE.min}
                  step={1}
                  className="w-[180px]"
                  onValueChange={(value) => update({ gridCols: value[0] + GRID_COLS_RANGE.min })}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </PopoverContent>
    </Popover>
  )
}

type DisplayOptionsMenuProps = {
  sections?: DisplayOptionSection[]
}

type TopBarSearchProps = {
  searchQuery: string
  onSearchQueryChange: (newValue: string) => void
} & DisplayOptionsMenuProps

function TopBarSearch({ searchQuery, onSearchQueryChange, sections }: TopBarSearchProps) {
  const t = useTranslations('TopBar')
  return (
    <motion.div
      className="flex gap-2"
      initial={{ y: 16, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.15 }}
      layout
    >
      <div className="flex-1 relative flex items-center max-w-2xl ml-1">
        <TextInput
          placeholder={t('searchRecipes')}
          clearable
          icon={Search}
          value={searchQuery}
          onValueChange={(_e, value) => onSearchQueryChange(value)}
          type="search"
        />
      </div>
      <DisplayOptionsMenu sections={sections} />
    </motion.div>
  )
}

type SelectAction = {
  icon: React.ReactNode
  tooltip: string
  onClick: () => void
  disabled?: boolean
}

type MoreAction = {
  icon: React.ReactNode
  label: string
  onClick: () => void
}

type TopBarSelectProps = {
  selectionLength: number
  onClearSelection: () => void
  selectActions: SelectAction[]
  moreActions?: MoreAction[]
}

function TopBarSelect({
  selectionLength,
  onClearSelection,
  selectActions,
  moreActions = [],
}: TopBarSelectProps) {
  const t = useTranslations('TopBar')
  return (
    <motion.div
      className="flex items-center gap-2 w-full max-w-2xl"
      initial={{ y: 16, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.15 }}
      layout
    >
      <IconButton
        iconSize="normal"
        variant="ghost"
        icon={<X />}
        tooltip={t('clearSelection')}
        onClick={onClearSelection}
      />
      <span className="mr-auto sm:mr-4 font-bold">
        {selectionLength} {t('selectedItems')}
      </span>
      {selectActions.map(({ icon, tooltip, onClick, disabled = false }, index) => (
        <IconButton
          key={index}
          iconSize="normal"
          variant="ghost"
          icon={icon}
          tooltip={tooltip}
          onClick={onClick}
          disabled={disabled}
        />
      ))}
      {moreActions.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <span>
              <IconButton
                iconSize="normal"
                variant="ghost"
                icon={<MoreVertical />}
                tooltip={t('moreActions')}
              />
            </span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {moreActions.map(({ icon, label, onClick }, index) => (
              <DropdownMenuItem key={index} className="gap-2" onClick={onClick}>
                {icon}
                {label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </motion.div>
  )
}

type TopBarSearchSelectProps = {
  mode: 'search' | 'select'
} & TopBarSearchProps &
  TopBarSelectProps

export function TopBarSearchSelect({
  mode = 'search',
  searchQuery,
  onSearchQueryChange,
  sections,
  onClearSelection,
  selectionLength,
  selectActions,
  moreActions,
}: TopBarSearchSelectProps) {
  return (
    <AnimatePresence initial={false}>
      {mode === 'select' ? (
        <TopBarSelect
          onClearSelection={onClearSelection}
          selectionLength={selectionLength}
          selectActions={selectActions}
          moreActions={moreActions}
        />
      ) : (
        <TopBarSearch
          searchQuery={searchQuery}
          onSearchQueryChange={onSearchQueryChange}
          sections={sections}
        />
      )}
    </AnimatePresence>
  )
}
