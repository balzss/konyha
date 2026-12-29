import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { shuffleArray } from '@/lib/utils'
import { api } from '@/lib/api'
import { ownerQuery } from '@/lib/urls'
import { usePageOwner } from '@/hooks/use-page-owner'
import { parseTotalTime } from '@shared/time'
import { matchesStatusFilter, type StatusFilter } from '@/lib/view-preferences'
import type { Recipe, SortOption } from '@shared/types'

/** Total time in minutes. Infinity when the recipe has no readable time, so it sorts after the rest. */
function totalMinutes(recipe: Recipe): number {
  const time = parseTotalTime(recipe.totalTime)
  return time ? time.hours * 60 + time.minutes : Infinity
}

type UseRecipesOptions = {
  // An array of recipe IDs to fetch. If undefined, all recipes are considered.
  ids?: string[]
  // The sorting strategy. Supports various options.
  sort?: SortOption
  // If true, returns only archived recipes. If false or undefined, returns only unarchived recipes.
  archived?: boolean
  // An array of tag IDs to filter by. Only recipes containing ALL specified tags will be returned.
  tags?: string[]
  // If set, returns only recipes with this status. 'ready' matches both ready statuses.
  status?: StatusFilter
}

/**
 * A custom hook to fetch, filter, and sort recipes using TanStack Query.
 * @param options - Optional configuration for filtering and sorting.
 */
export const useRecipes = (options?: UseRecipesOptions) => {
  const { handle, loading: ownerLoading } = usePageOwner()
  const {
    data: recipes,
    isPending: loading,
    error,
  } = useQuery({
    // Every filter runs in `select`, so the home page and the sidebar share one cached list per owner
    queryKey: ['recipes', handle],
    enabled: !ownerLoading,

    queryFn: () => api<Recipe[]>(`/api/recipes${ownerQuery(handle)}`),

    // The 'select' option transforms or selects a part of the data.
    // TanStack Query will memoize the result of this function, re-running it
    // only when the source data changes.
    select: (recipes: Recipe[]) => {
      if (options?.ids?.length === 0) {
        return
      }

      let filteredRecipes = recipes

      if (options?.archived !== undefined) {
        filteredRecipes = filteredRecipes.filter(
          (recipe) => Boolean(recipe.archived) === options.archived
        )
      }

      // Filter by specific IDs if provided
      if (options?.ids && options.ids.length > 0) {
        const idSet = new Set(options.ids)
        filteredRecipes = filteredRecipes.filter((recipe) => idSet.has(recipe.id))
      }

      // Filter by tags if provided - recipe must contain ALL specified tags
      if (options?.tags && options.tags.length > 0) {
        filteredRecipes = filteredRecipes.filter((recipe) =>
          options.tags!.every((tagId) => recipe.tags.some((tag) => tag.id === tagId))
        )
      }

      if (options?.status) {
        filteredRecipes = filteredRecipes.filter((recipe) =>
          matchesStatusFilter(recipe.status, options.status!)
        )
      }

      return filteredRecipes
    },
  })

  // The sorting is a "view concern" and is handled separately to avoid
  // re-shuffling/re-sorting on every render.
  const processedRecipes = useMemo(() => {
    if (!recipes) return []

    switch (options?.sort) {
      case 'random':
        // This shuffle will only re-run if the `recipes` array reference
        // or the sort option changes.
        return shuffleArray(recipes)
      case 'title-asc':
        return [...recipes].sort((a, b) => a.title.localeCompare(b.title))
      case 'title-desc':
        return [...recipes].sort((a, b) => b.title.localeCompare(a.title))
      case 'updated-asc':
        return [...recipes].sort((a, b) => {
          const dateA = new Date(a.updatedAt || 0).getTime()
          const dateB = new Date(b.updatedAt || 0).getTime()
          return dateA - dateB
        })
      case 'updated-desc':
        return [...recipes].sort((a, b) => {
          const dateA = new Date(a.updatedAt || 0).getTime()
          const dateB = new Date(b.updatedAt || 0).getTime()
          return dateB - dateA
        })
      case 'time-asc':
        return [...recipes].sort((a, b) => totalMinutes(a) - totalMinutes(b))
      case 'time-desc':
        return [...recipes].sort((a, b) => {
          const minutesA = totalMinutes(a)
          const minutesB = totalMinutes(b)
          // Recipes without a time stay last in both directions.
          if (minutesA === Infinity || minutesB === Infinity)
            return minutesA === minutesB ? 0 : minutesA === Infinity ? 1 : -1
          return minutesB - minutesA
        })
      default:
        return recipes
    }
  }, [recipes, options?.sort])

  return { recipes: processedRecipes, loading, error }
}
