import { useTranslations } from 'use-intl'
import {
  Archive,
  ArchiveRestore,
  Trash2,
  Share2,
  EllipsisVertical,
  Pencil,
  Copy,
  Hammer,
  CircleCheck,
  CircleCheckBig,
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { IconButton } from '@/components/inputs/IconButton'
import { myToast } from '@/components/feedback/toast'
import { ShareDialog } from './ShareDialog'
import {
  useCreateRecipe,
  useDeleteRecipe,
  useUpdateRecipes,
} from '@/features/recipes/hooks/use-recipe-mutations'
import { getRecipeViewUrl, getRecipeEditUrl } from '@/lib/urls'
import { useIsRecipeOwner } from '@/features/recipes/hooks/use-is-recipe-owner'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { useFeatures } from '@/hooks/use-features'
import { useIsMobile } from '@/hooks/use-mobile'
import { swallowNextClick } from '@/lib/swallow-next-click'
import { getErrorMessage } from '@/lib/utils'
import { READY_STATUS, statusMessageValue } from '@/lib/client-mode'
import type { Recipe } from '@shared/types'

type RecipeCardActionsProps = {
  recipeData: Recipe
  archivedMode: boolean
  /** Puts the card into selection mode, selecting it */
  onSelect?: () => void
}

/** The buttons in the bottom corner of a recipe card. Which ones show depends on the mode. */
export function RecipeCardActions({ recipeData, archivedMode, onSelect }: RecipeCardActionsProps) {
  const t = useTranslations('RecipeCard')
  const isOwner = useIsRecipeOwner(recipeData)
  const { archive: archiveEnabled } = useFeatures()
  const isMobile = useIsMobile()
  const createRecipe = useCreateRecipe()
  const updateRecipes = useUpdateRecipes()
  const deleteRecipe = useDeleteRecipe()
  const { confirmDelete } = useConfirmDialog()
  const { id, status } = recipeData
  const inDevelopment = status === 'development'

  const showError = (error: unknown) =>
    myToast({ message: `${t('actionFailed')} ${getErrorMessage(error)}` })

  const handleDuplicateRecipe = () => {
    const { id: _id, ...recipeDataWithoutId } = recipeData
    const duplicatedRecipe = {
      ...recipeDataWithoutId,
      title: t('copyTitle', { title: recipeData.title }),
      // A copy is new work, so it starts out in development
      status: 'development' as const,
    }
    createRecipe.mutate(duplicatedRecipe, {
      onSuccess: () => {
        myToast({
          message: t('recipeDuplicated'),
        })
      },
      onError: showError,
    })
  }

  // Archiving and status changes send only the changed field. Sending the whole recipe would write back
  // the list's cached copy over newer edits, and would count a status change as an edit to the recipe.
  const handleArchiveRecipe = (archived: boolean = true) => {
    updateRecipes.mutate(
      { ids: [id], data: { archived } },
      {
        onSuccess: () => {
          myToast({
            message: archived ? t('recipeArchived') : t('recipeRestored'),
            action: {
              label: t('undo'),
              onClick: () =>
                updateRecipes.mutate(
                  { ids: [id], data: { archived: !archived } },
                  { onError: showError }
                ),
            },
          })
        },
        onError: showError,
      }
    )
  }

  // Without the archive, deleting is how a recipe leaves the list
  const handleDeleteRecipe = async () => {
    const confirmed = await confirmDelete({ name: recipeData.title })
    if (!confirmed) return
    deleteRecipe.mutate(id, {
      onSuccess: () => myToast({ message: t('recipeDeleted') }),
      onError: showError,
    })
  }

  const handleToggleStatus = () => {
    const previous = status
    const next = previous === 'development' ? READY_STATUS : 'development'
    updateRecipes.mutate(
      { ids: [id], data: { status: next } },
      {
        onSuccess: () => {
          myToast({
            message: t('statusChanged', { status: statusMessageValue(next) }),
            action: {
              label: t('undo'),
              onClick: () =>
                updateRecipes.mutate(
                  { ids: [id], data: { status: previous } },
                  { onError: showError }
                ),
            },
          })
        },
        onError: showError,
      }
    )
  }

  const recipeUrl = `${window.location.origin}${getRecipeViewUrl(id)}`

  if (archivedMode) {
    return (
      isOwner && (
        <IconButton
          icon={<ArchiveRestore />}
          tooltip={t('restore')}
          iconSize="small"
          onClick={() => handleArchiveRecipe(false)}
        />
      )
    )
  }

  return (
    <>
      {isOwner && (
        <IconButton
          icon={<Pencil />}
          tooltip={t('edit')}
          iconSize="small"
          href={getRecipeEditUrl(id)}
          state={{ backOnClose: true }}
          viewTransition
        />
      )}
      <ShareDialog
        recipe={recipeData}
        trigger={<IconButton icon={<Share2 />} tooltip={t('share')} iconSize="small" />}
        recipeUrl={recipeUrl}
      />
      {isOwner && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <IconButton icon={<EllipsisVertical />} tooltip={t('moreOptions')} iconSize="small" />
          </DropdownMenuTrigger>
          {/* The menu is portaled, but React clicks still bubble to the card, which would toggle the selection back off */}
          <DropdownMenuContent
            align="end"
            // The finger covers what's below the button on touch devices, so prefer opening upward
            side={isMobile ? 'top' : 'bottom'}
            onPointerDownOutside={swallowNextClick}
            onClick={(e) => e.stopPropagation()}
          >
            {onSelect && (
              <DropdownMenuItem onClick={onSelect}>
                <CircleCheckBig className="mr-2 h-4 w-4" />
                {t('select')}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={handleDuplicateRecipe}>
              <Copy className="mr-2 h-4 w-4" />
              {t('duplicate')}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleToggleStatus}>
              {inDevelopment ? (
                <CircleCheck className="mr-2 h-4 w-4" />
              ) : (
                <Hammer className="mr-2 h-4 w-4" />
              )}
              {inDevelopment ? t('markReady') : t('markDevelopment')}
            </DropdownMenuItem>
            {archiveEnabled ? (
              <DropdownMenuItem onClick={() => handleArchiveRecipe()}>
                <Archive className="mr-2 h-4 w-4" />
                {t('archive')}
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onClick={handleDeleteRecipe}>
                <Trash2 className="mr-2 h-4 w-4" />
                {t('delete')}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </>
  )
}
