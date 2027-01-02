import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslations } from 'use-intl'
import { Eraser, Ellipsis, Save, TextCursorInput, FileText } from 'lucide-react'
import { PageShell } from '@/app/layout/PageShell'
import { CloseButton } from '@/components/layout/CloseButton'
import { IconButton } from '@/components/inputs/IconButton'
import { myToast } from '@/components/feedback/toast'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { FormView } from './FormView'
import { RawView } from './RawView'
import type { DraftGetter, SaveAction } from './use-save-action'
import { useRecipes } from '@/features/recipes/hooks/use-recipes'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { useGoBack } from '@/hooks/use-go-back'
import { getRecipeViewUrl } from '@/lib/urls'
import { useIdeaMutations } from '@/features/ideas/use-ideas'
import { ApiError } from '@/lib/api'
import { useRejectContribution } from '@/features/contributions/use-contributions'
import type { FromContributionState, FromIdeaState, RecipeDraft } from '@shared/types'
import { usePageTitle } from '@/hooks/use-page-title'
import { contributionToDraft } from '@/features/recipes/lib/contribution-draft'
import {
  clearRecipeDraft,
  flushRecipeDraft,
  loadRecipeDraft,
  scheduleRecipeDraft,
} from '@/features/recipes/lib/recipe-draft-cache'

/**
 * Reads what the user has entered in the current view. `null` means nothing to carry over,
 * `undefined` means the content can't be converted to the other mode.
 */

const MODES = [
  { value: 'form', icon: TextCursorInput, labelKey: 'formMode' },
  { value: 'raw', icon: FileText, labelKey: 'markdownMode' },
] as const

/** A form the user emptied again has nothing worth keeping. */
const hasContent = (draft: RecipeDraft) =>
  Boolean(
    draft.title.trim() ||
      draft.ingredients.length ||
      draft.instructions.length ||
      draft.notes.length ||
      draft.tags.length ||
      draft.totalTime ||
      draft.yield
  )

type NewRecipeViewProps = {
  recipeId?: string
  resetTrigger?: number
}

export default function EditRecipeView({ recipeId }: NewRecipeViewProps) {
  const [formResetTrigger, setFormResetTrigger] = useState<number>(0)
  const location = useLocation()
  // Set when the editor was opened from a guest's submission, which stays in the inbox until saved
  const fromContribution = recipeId
    ? undefined
    : (location.state as FromContributionState | null)?.fromContribution
  // What the user entered, handed from one mode to the other when switching
  // A new recipe starts from the submission it was opened for, else from the draft left on this
  // device, if there is one
  const [draft, setDraft] = useState<RecipeDraft | null>(() => {
    if (recipeId) return null
    return fromContribution ? contributionToDraft(fromContribution) : loadRecipeDraft()
  })
  const draftGetter = useRef<DraftGetter | null>(null)
  const [saveAction, setSaveAction] = useState<SaveAction | null>(null)
  const { confirm } = useConfirmDialog()

  const t = useTranslations('EditRecipeView')
  const tIdeas = useTranslations('IdeasPage')
  const [mode, setMode] = useState<'form' | 'raw'>('form')

  const navigate = useNavigate()
  const rejectContribution = useRejectContribution()
  const { restoreIdea } = useIdeaMutations()
  // Set when this recipe was just made from an idea
  const fromIdea = (location.state as FromIdeaState | null)?.fromIdea
  const { recipes } = useRecipes({
    ids: recipeId ? [recipeId] : [],
  })

  const recipeToEdit = recipeId ? recipes[0] : undefined
  usePageTitle(recipeToEdit ? t('editRecipeTitle', { title: recipeToEdit.title }) : t('newRecipe'))
  const inNewRecipeMode = !recipeId // if there is no recipe id, this is a new recipe
  // The device draft belongs to the owner's own new recipe. A submission has the inbox as its source.
  const keepsDeviceDraft = inNewRecipeMode && !fromContribution
  // The contributor field is opened from the menu, removed from its label row, and shown on its own when there is a name
  const [guestNameChoice, setGuestNameChoice] = useState<'open' | 'removed' | null>(null)
  const showGuestName =
    guestNameChoice === 'open' ||
    (guestNameChoice === null && Boolean(recipeToEdit?.guestName || draft?.guestName))

  // A new recipe is kept as a draft on this device while it is edited, so closing the page, going
  // back or the browser killing the tab never loses it. The draft opened with is not overwritten
  // by the empty form it is applied to, so nothing empty is stored until it has shown up.
  const awaitingRestore = useRef(draft !== null)
  const handleContentChange = useCallback(() => {
    if (!keepsDeviceDraft) return
    const current = draftGetter.current?.()
    // Markdown that isn't a single recipe yet can't be kept. The last draft stays.
    if (current === undefined) return
    const draftToKeep = current && hasContent(current) ? current : null
    if (draftToKeep) awaitingRestore.current = false
    else if (awaitingRestore.current) return
    scheduleRecipeDraft(draftToKeep)
  }, [keepsDeviceDraft])

  // Writes a draft that is still waiting when the page is hidden or the editor closes
  useEffect(() => {
    if (!keepsDeviceDraft) return
    const flushWhenHidden = () => {
      if (document.visibilityState === 'hidden') flushRecipeDraft()
    }
    document.addEventListener('visibilitychange', flushWhenHidden)
    window.addEventListener('pagehide', flushRecipeDraft)
    return () => {
      document.removeEventListener('visibilitychange', flushWhenHidden)
      window.removeEventListener('pagehide', flushRecipeDraft)
      flushRecipeDraft()
    }
  }, [keepsDeviceDraft])

  const handleSwitchMode = async (target: 'form' | 'raw') => {
    if (target === mode) return
    const current = draftGetter.current?.()

    // Only ask when the markdown can't be read as a single recipe, because then it can't be carried over
    if (current === undefined) {
      const discard = await confirm({
        title: t('cannotConvertTitle'),
        description: t('cannotConvertDescription'),
        confirmText: t('discard'),
        destructive: true,
      })
      if (!discard) return
    }

    setDraft(current ?? null)
    setMode(target)
  }

  // A saved submission leaves the inbox. The recipe is already saved, so a failed delete only warns.
  const handleCreated = () => {
    if (!fromContribution) return clearRecipeDraft()
    rejectContribution.mutate(fromContribution.id, {
      onError: () => myToast({ message: t('submissionNotRemoved') }),
    })
  }

  const goBack = useGoBack()
  // An existing recipe closes to its view page. When a list or the view page opened the editor,
  // that page is still the previous entry, so go back to it (search and scroll included) and the
  // system back gesture and Close agree. Saving refreshes the recipe queries, so it shows the result.
  const backOnClose = (location.state as { backOnClose?: boolean } | null)?.backOnClose
  const leavePage = () => {
    if (!recipeId) return goBack()
    if (backOnClose) return navigate(-1)
    navigate(getRecipeViewUrl(recipeId), { replace: true })
  }

  // A recipe made from an idea goes back to being an idea when closed. The server refuses once
  // the recipe has been saved with changes. Then it stays, and Close just leaves.
  const handleClosePage = async () => {
    // The draft is already kept as it is edited, so closing only asks about throwing it away.
    // Dismissing the dialog counts as Keep, so nothing is lost by accident.
    if (keepsDeviceDraft) {
      const current = draftGetter.current?.()
      if (current === undefined || (current && hasContent(current))) {
        const discard = await confirm({
          title: t('keepDraftTitle'),
          description: t('keepDraftDescription'),
          confirmText: t('discard'),
          cancelText: t('keepDraft'),
          destructive: true,
        })
        if (discard) {
          awaitingRestore.current = false
          clearRecipeDraft()
        }
      }
      return leavePage()
    }
    if (fromContribution) return leavePage()
    if (!fromIdea || !recipeId) return leavePage()
    if (restoreIdea.isPending) return
    restoreIdea.mutate(
      { recipeId, idea: fromIdea.idea, index: fromIdea.index },
      {
        onSuccess: () => {
          navigate('/ideas', { replace: true })
          myToast({ message: tIdeas('undone') })
        },
        onError: (error) => {
          if (!(error instanceof ApiError && error.status === 409)) {
            myToast({ message: tIdeas('undoFailed') })
          }
          leavePage()
        },
      }
    )
  }

  return (
    <PageShell
      hideSidebarToggleMobile
      topBarContent={
        <div className="flex items-center gap-2">
          <CloseButton onClick={handleClosePage} />
          <span className="mr-auto min-w-0 truncate font-bold">
            {recipeToEdit ? t('editRecipeTitle', { title: recipeToEdit.title }) : t('newRecipe')}
          </span>
          {saveAction && (
            <Button
              type="button"
              size="sm"
              className="animate-in fade-in-0 duration-150 motion-reduce:animate-none"
              variant={saveAction.disabled ? 'ghost' : 'default'}
              aria-label={saveAction.label}
              disabled={saveAction.disabled}
              onClick={saveAction.onSave}
            >
              <Save className="h-4 w-4" />
              <span className="hidden sm:inline">{saveAction.label}</span>
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <IconButton
                iconSize="normal"
                variant="ghost"
                icon={<Ellipsis />}
                tooltip={t('moreOptions')}
              />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56">
              <DropdownMenuLabel>{t('editorMode')}</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={mode}
                onValueChange={(value) => handleSwitchMode(value as typeof mode)}
              >
                {MODES.map(({ value, icon: Icon, labelKey }) => (
                  <DropdownMenuRadioItem key={value} value={value} className="gap-2">
                    <Icon className="h-4 w-4" />
                    {t(labelKey)}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
              <DropdownMenuSeparator />
              {mode === 'form' && !showGuestName && (
                <>
                  <DropdownMenuItem onClick={() => setGuestNameChoice('open')}>
                    {t('addContributor')}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                </>
              )}
              <DropdownMenuItem
                className="gap-2"
                onClick={() => {
                  if (keepsDeviceDraft) {
                    awaitingRestore.current = false
                    clearRecipeDraft()
                  }
                  setFormResetTrigger((n) => n + 1)
                }}
              >
                <Eraser className="h-4 w-4" />
                {t(inNewRecipeMode ? 'clearRecipe' : 'resetChanges')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      }
    >
      {(inNewRecipeMode || recipeToEdit) && (
        <>
          {mode === 'raw' ? (
            <RawView
              initialRecipe={recipeToEdit}
              draft={draft}
              draftGetter={draftGetter}
              onContentChange={handleContentChange}
              onSaveActionChange={setSaveAction}
              onCreated={handleCreated}
            />
          ) : (
            <FormView
              initialRecipe={recipeToEdit}
              resetTrigger={formResetTrigger}
              showGuestName={showGuestName}
              onRemoveGuestName={() => setGuestNameChoice('removed')}
              draft={draft}
              draftGetter={draftGetter}
              onContentChange={handleContentChange}
              onSaveActionChange={setSaveAction}
              onCreated={handleCreated}
            />
          )}
        </>
      )}
    </PageShell>
  )
}
