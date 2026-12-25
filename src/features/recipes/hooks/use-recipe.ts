import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Recipe } from '@shared/types'

/**
 * One recipe from the server, with its owner. It can belong to anyone, so it doesn't depend on
 * whose page was open before. A list that is already cached fills in until the answer arrives.
 */
export const useRecipe = (id: string) => {
  const queryClient = useQueryClient()
  const { data, isPending, error } = useQuery({
    // An object keeps this apart from the per-owner lists, which have a handle in this place.
    // Invalidating ['recipes'] still reaches it.
    queryKey: ['recipes', { id }],
    queryFn: () => api<Recipe>(`/api/recipes/${id}`),
    placeholderData: () =>
      queryClient
        .getQueriesData<Recipe[] | Recipe>({ queryKey: ['recipes'] })
        .flatMap(([, cached]) => (Array.isArray(cached) ? cached : []))
        .find((recipe) => recipe.id === id),
  })
  return { recipe: data, loading: isPending, error }
}
