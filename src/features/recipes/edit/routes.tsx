import type { ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import NotFoundPage from '@/app/NotFoundPage'
import { useSession } from '@/app/providers/SessionProvider'
import { EditorOnly } from '@/components/layout/EditorOnly'
import { Loader } from '@/components/layout/Loader'
import { useRecipe } from '@/features/recipes/hooks/use-recipe'
import EditRecipeView from './EditRecipeView'

// Only the owner edits a recipe. The Worker refuses anyone else, so this just spares them a form.
function RecipeOwnerOnly({ id, children }: { id: string; children: ReactNode }) {
  const { user } = useSession()
  const { recipe, loading } = useRecipe(id)
  if (loading) return <Loader />
  if (!recipe || recipe.ownerId !== user?.id) return <NotFoundPage />
  return <>{children}</>
}

export function EditRecipeRoute() {
  const { id } = useParams()
  return (
    <EditorOnly>
      <RecipeOwnerOnly id={id!}>
        <EditRecipeView recipeId={id!} />
      </RecipeOwnerOnly>
    </EditorOnly>
  )
}

export function NewRecipeRoute() {
  return (
    <EditorOnly>
      <EditRecipeView />
    </EditorOnly>
  )
}
