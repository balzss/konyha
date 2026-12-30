import { useNavigate } from 'react-router-dom'
import { useEffect, type MutableRefObject } from 'react'
import { useTranslations } from 'use-intl'
import { Ellipsis, Trash2 } from 'lucide-react'
import { useForm, useWatch, Controller, type SubmitHandler } from 'react-hook-form'
import { IconButton } from '@/components/inputs/IconButton'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { PageLayout } from '@/components/layout/PageLayout'
import { SortableList } from '@/components/inputs/SortableList'
import { SortableGroups } from '@/components/inputs/SortableGroups'
import { TagEditor } from '@/features/tags/TagEditor'
import { YieldDialog } from '@/features/recipes/components/YieldDialog'
import { TotalTimeDialog } from '@/features/recipes/components/TotalTimeDialog'
import { myToast } from '@/components/feedback/toast'
import { getRecipeEditUrl } from '@/lib/urls'
import { getErrorMessage } from '@/lib/utils'
import { useRecipeMutations } from '@/features/recipes/hooks/use-recipe-mutations'
import { useFormNavigationGuard } from '@/hooks/use-form-navigation-guard'
import {
  CONTRIBUTION_LIMITS,
  RECIPE_STATUSES,
  type Tag,
  type Recipe,
  type RecipeDraft,
} from '@shared/types'
import { clearRecipeDraft } from '@/features/recipes/lib/recipe-draft-cache'
import type { DraftGetter } from './use-save-action'
import { useSaveAction, type SaveAction } from './use-save-action'
import { isClientMode, READY_STATUS } from '@/lib/client-mode'

// Without a server nothing is public, so the client build has drafts and ready recipes only
const STATUS_OPTIONS = isClientMode ? (['development', READY_STATUS] as const) : RECIPE_STATUSES

type RecipeForm = Omit<Recipe, 'id' | 'tags'> & {
  tags: Tag[]
}

type FormViewProps = {
  initialRecipe?: Recipe
  resetTrigger?: number
  /** The contributor field is hidden until asked for, since few recipes have one */
  showGuestName?: boolean
  /** Hides the contributor field again */
  onRemoveGuestName?: () => void
  /** Content carried over from markdown mode */
  draft?: RecipeDraft | null
  draftGetter?: MutableRefObject<DraftGetter | null>
  /** Called after the form changed, once `draftGetter` reflects it */
  onContentChange?: () => void
  onSaveActionChange?: (action: SaveAction | null) => void
}

export function FormView({
  initialRecipe,
  resetTrigger,
  showGuestName,
  onRemoveGuestName,
  draft,
  draftGetter,
  onContentChange,
  onSaveActionChange,
}: FormViewProps) {
  const t = useTranslations('FormView')
  const navigate = useNavigate()
  const { createRecipe, updateRecipe } = useRecipeMutations()

  const {
    register,
    control,
    handleSubmit,
    reset,
    getValues,
    setValue,
    formState: { isDirty, isValid, errors },
  } = useForm<RecipeForm>({
    defaultValues: {
      ingredients: [],
      instructions: [],
      notes: [],
      status: 'development',
      ...initialRecipe,
      tags: initialRecipe?.tags ?? [],
    },
    mode: 'onChange',
  })

  useEffect(() => {
    reset()
  }, [resetTrigger, reset])

  // Removing the contributor clears the name, so saving drops it from the recipe
  useEffect(() => {
    if (!showGuestName && getValues('guestName')) {
      setValue('guestName', null, { shouldDirty: true, shouldValidate: true })
    }
  }, [showGuestName, getValues, setValue])

  // Apply what was entered in markdown mode. Keeping the original defaults makes the form dirty,
  // so it still counts as unsaved and the save button follows the usual rules.
  useEffect(() => {
    if (draft) reset({ ...getValues(), ...draft }, { keepDefaultValues: true })
  }, [draft, reset, getValues])

  // Let the parent read the form when switching to markdown mode
  useEffect(() => {
    if (!draftGetter) return
    draftGetter.current = () => {
      if (!isDirty) return null
      const values = getValues()
      return {
        title: values.title ?? '',
        ingredients: values.ingredients ?? [],
        instructions: values.instructions ?? [],
        notes: values.notes ?? [],
        tags: values.tags ?? [],
        totalTime: values.totalTime ?? null,
        yield: values.yield ?? null,
        status: values.status,
        guestName: values.guestName ?? null,
      }
    }
    return () => {
      draftGetter.current = null
    }
  }, [draftGetter, getValues, isDirty])

  const values = useWatch({ control })
  useEffect(() => {
    onContentChange?.()
  }, [values, isDirty, onContentChange])

  // Block navigation when there are unsaved changes. A new recipe is not blocked: the parent
  // keeps it as a draft while it is edited.
  useFormNavigationGuard({
    isDirty: isDirty && !!initialRecipe,
    message: {
      title: t('unsavedChanges'),
      description: t('unsavedChangesDescription'),
      confirmText: t('leave'),
      cancelText: t('stay'),
    },
  })

  const showSaveError = (error: unknown) =>
    myToast({ message: `${t('saveFailed')} ${getErrorMessage(error)}` })

  const onSubmit: SubmitHandler<RecipeForm> = (submitData) => {
    if (!isValid) {
      myToast({
        message: t('invalidRecipeData'),
      })
      return
    }

    if (initialRecipe) {
      updateRecipe.mutate(
        {
          data: submitData,
          id: initialRecipe.id,
        },
        {
          onError: showSaveError,
          onSuccess: () => {
            // Stay on the page; the saved values become the new baseline
            reset(submitData)
            myToast({
              message: t('recipeUpdated'),
            })
          },
        }
      )
    } else {
      createRecipe.mutate(submitData, {
        onError: showSaveError,
        onSuccess: (newlyCreatedRecipes) => {
          clearRecipeDraft()
          navigate(getRecipeEditUrl(newlyCreatedRecipes[0].id), { replace: true })
          myToast({
            message: t('recipeCreated'),
          })
        },
      })
    }
  }

  const submit = handleSubmit(onSubmit)

  useSaveAction(onSaveActionChange, {
    label: t('saveRecipe'),
    disabled: !isValid || !isDirty,
    onSave: () => void submit(),
  })

  return (
    <PageLayout className="pb-8">
      <form onSubmit={submit} className="flex flex-col gap-6">
        <div className="grid w-full items-center gap-2">
          <Label htmlFor="recipe-title">{t('recipeTitle')}</Label>
          <Input
            type="text"
            autoComplete="off"
            // A blank new recipe starts at the title. Existing and restored recipes keep the page as is.
            autoFocus={!initialRecipe && !draft}
            {...register('title', {
              required: t('recipeTitleRequired'),
              minLength: {
                value: 1,
                message: t('recipeTitleRequired'),
              },
            })}
          />
          {errors.title && (
            <p className="text-sm text-red-500 animate-in fade-in-0 slide-in-from-top-1 duration-150 motion-reduce:animate-none">
              {errors.title.message}
            </p>
          )}
        </div>

        <Controller
          control={control}
          name="ingredients"
          render={({ field }) => (
            <SortableGroups
              data={field.value}
              onDataChange={field.onChange}
              defaultLabel={t('ingredients')}
            />
          )}
        />

        <Controller
          control={control}
          name="instructions"
          render={({ field }) => (
            <SortableList
              label={t('instructions')}
              addItemLabel={t(field.value.length === 0 ? 'addFirstInstruction' : 'addInstruction')}
              items={field.value}
              onItemsChange={field.onChange}
              multiLine
            />
          )}
        />

        <Controller
          control={control}
          name="tags"
          render={({ field }) => (
            <TagEditor
              label={t('tags')}
              buttonLabel={t('addTag')}
              dialogTitle={t('addTagTitle')}
              tags={field.value}
              onTagChange={field.onChange}
              allowCreate
              fullWidthButton
            />
          )}
        />

        <div className="mb-3 flex gap-2">
          <Controller
            control={control}
            name="yield"
            render={({ field }) => (
              <YieldDialog yieldValue={field.value || ''} onYieldValueChange={field.onChange} />
            )}
          />
          <Controller
            control={control}
            name="totalTime"
            render={({ field }) => (
              <TotalTimeDialog
                totalTimeValue={field.value || ''}
                onTotalTimeValueChange={field.onChange}
              />
            )}
          />
        </div>

        <Controller
          control={control}
          name="notes"
          render={({ field }) => (
            <SortableList
              // Notes are optional, so an empty list shows only the add button
              label={field.value.length > 0 ? t('notes') : undefined}
              addItemLabel={t('addNote')}
              flushWhenEmpty
              items={field.value}
              onItemsChange={field.onChange}
              multiLine
            />
          )}
        />

        <div className="grid w-full items-center gap-2">
          <Label htmlFor="recipe-status">{t('status')}</Label>
          <Controller
            control={control}
            name="status"
            render={({ field }) => (
              <Select
                value={isClientMode && field.value !== 'development' ? READY_STATUS : field.value}
                onValueChange={field.onChange}
              >
                <SelectTrigger id="recipe-status" className="w-[180px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((status) => (
                    <SelectItem key={status} value={status}>
                      {t(
                        isClientMode && status !== 'development'
                          ? 'status_ready'
                          : `status_${status}`
                      )}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </div>

        {showGuestName && (
          <div className="grid w-full items-center gap-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="recipe-guest-name">{t('guestName')}</Label>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <IconButton
                    icon={<Ellipsis />}
                    tooltip={t('moreOptions')}
                    variant="ghost"
                    iconSize="small"
                    className="-my-1"
                  />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem className="gap-2" onSelect={onRemoveGuestName}>
                    <Trash2 className="h-4 w-4" />
                    {t('removeContributor')}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <Input
              id="recipe-guest-name"
              autoFocus
              type="text"
              autoComplete="off"
              maxLength={CONTRIBUTION_LIMITS.nameLength}
              {...register('guestName')}
            />
            <p className="text-sm text-muted-foreground">{t('guestNameHint')}</p>
          </div>
        )}
      </form>
    </PageLayout>
  )
}
