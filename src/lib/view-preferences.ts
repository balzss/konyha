import { RECIPE_STATUSES, isReady, type RecipeStatus, type SortOption } from '@shared/types'

export type StatusFilter = RecipeStatus | 'ready' | 'contributed' | 'all'

/** `contributed` finds any recipe with a guest credit, whether a guest sent it or the owner added the name. */
export const matchesStatusFilter = (
  recipe: { status: RecipeStatus; guestName?: string | null },
  filter: StatusFilter
) => {
  if (filter === 'all') return true
  if (filter === 'contributed') return Boolean(recipe.guestName)
  return filter === 'ready' ? isReady(recipe.status) : recipe.status === filter
}

/** How a visitor likes to look at the recipe lists. Kept in the browser, not on the server. */
export type ViewPreferences = {
  sort: SortOption
  layout: 'list' | 'grid'
  /** The most columns the grid may use on a wide screen */
  gridCols: number
  /** Which recipes to list: everything, one status, or both ready ones */
  status: StatusFilter
}

export const DEFAULT_VIEW_PREFERENCES: ViewPreferences = {
  sort: 'updated-desc',
  layout: 'list',
  gridCols: 5,
  status: 'all',
}

export const GRID_COLS_RANGE = { min: 2, max: 5 } as const

/** Status filters asked for less often. The filters card keeps them in a menu instead of on the row. */
export const EXTRA_STATUS_FILTERS: StatusFilter[] = ['ready_public', 'ready_private', 'contributed']

export const isExtraStatusFilter = (status: StatusFilter) => EXTRA_STATUS_FILTERS.includes(status)

/** Whether the list is narrowed by a status or by tags. */
export const filtersActive = (status: StatusFilter, hasTags: boolean) =>
  hasTags || status !== DEFAULT_VIEW_PREFERENCES.status

const SORT_OPTIONS: SortOption[] = [
  'random',
  'title-asc',
  'title-desc',
  'updated-asc',
  'updated-desc',
  'time-asc',
  'time-desc',
]

/** Reads stored JSON. Anything missing or invalid falls back to its default, field by field. */
export function parseViewPreferences(raw: string | null | undefined): ViewPreferences {
  let stored: Record<string, unknown> = {}
  try {
    const parsed = raw ? JSON.parse(raw) : null
    if (parsed && typeof parsed === 'object') stored = parsed
  } catch {
    /* corrupt value: use the defaults */
  }

  const { sort, layout, gridCols, status } = stored
  return {
    sort: SORT_OPTIONS.includes(sort as SortOption)
      ? (sort as SortOption)
      : DEFAULT_VIEW_PREFERENCES.sort,
    layout: layout === 'list' || layout === 'grid' ? layout : DEFAULT_VIEW_PREFERENCES.layout,
    gridCols:
      typeof gridCols === 'number' &&
      Number.isInteger(gridCols) &&
      gridCols >= GRID_COLS_RANGE.min &&
      gridCols <= GRID_COLS_RANGE.max
        ? gridCols
        : DEFAULT_VIEW_PREFERENCES.gridCols,
    status:
      status === 'all' ||
      status === 'ready' ||
      status === 'contributed' ||
      RECIPE_STATUSES.includes(status as RecipeStatus)
        ? (status as StatusFilter)
        : DEFAULT_VIEW_PREFERENCES.status,
  }
}
