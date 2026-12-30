import { useState } from 'react'
import { useTranslations } from 'use-intl'
import { AnimatePresence, motion } from 'motion/react'
import { LayoutGrid, LayoutList, SlidersHorizontal, Search, X, MoreVertical } from 'lucide-react'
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
import { GRID_COLS_RANGE } from '@/lib/view-preferences'
import { type SortOption } from '@shared/types'

type DisplayOptionSection = 'sort'

const ALL_DISPLAY_OPTION_SECTIONS: DisplayOptionSection[] = ['sort']

function DisplayOptionsMenu({ sections = ALL_DISPLAY_OPTION_SECTIONS }: DisplayOptionsMenuProps) {
  const t = useTranslations('TopBar')
  const { sort, layout, gridCols, update } = useViewPreferences()
  const showSort = sections.includes('sort')
  const [open, setOpen] = useState<boolean>(false)

  return (
    <Popover modal open={open} onOpenChange={(newValue) => setOpen(newValue)}>
      <PopoverTrigger asChild>
        <span>
          <IconButton
            iconSize="normal"
            variant="ghost"
            icon={<SlidersHorizontal />}
            tooltip={t('viewOptions')}
            isActive={open}
            aria-label={t('viewOptions')}
          />
        </span>
      </PopoverTrigger>
      <PopoverContent className="mx-2 flex w-80 max-w-[calc(100vw-1rem)] flex-col gap-4">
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
          <Label id="layoutLabel">{t('layout')}</Label>
          <ToggleGroup
            type="single"
            size="sm"
            variant="outline"
            aria-labelledby="layoutLabel"
            value={layout}
            onValueChange={(newLayout: 'list' | 'grid' | '') => {
              if (newLayout) update({ layout: newLayout })
            }}
          >
            <ToggleGroupItem value="list" aria-label={t('list')} title={t('list')}>
              <LayoutList />
            </ToggleGroupItem>
            <ToggleGroupItem value="grid" aria-label={t('grid')} title={t('grid')}>
              <LayoutGrid />
            </ToggleGroupItem>
          </ToggleGroup>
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
                <Label htmlFor="gridColsSlider">{t('maxCols', { cols: gridCols })}</Label>
                <Slider
                  id="gridColsSlider"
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
