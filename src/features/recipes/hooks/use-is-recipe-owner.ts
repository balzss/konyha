import { useSession } from '@/app/providers/SessionProvider'
import type { Recipe } from '@shared/types'

/** True when the signed-in user owns the recipe, the only case that shows its edit controls. */
export function useIsRecipeOwner(recipe: Pick<Recipe, 'ownerId'>) {
  const { user } = useSession()
  return user !== null && recipe.ownerId != null && recipe.ownerId === user.id
}
