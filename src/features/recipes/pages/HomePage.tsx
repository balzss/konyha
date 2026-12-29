import { useDeferredValue, useMemo } from 'react'
import { useTranslations } from 'use-intl'
import {
  Archive,
  ListChecks,
  FilePlus,
  BookOpenText,
  Hammer,
  CircleCheck,
  Trash2,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { Button } from '@/components/ui/button'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { PageShell } from '@/app/layout/PageShell'
import { RecipeCard } from '@/features/recipes/components/RecipeCard'
import { PageLayout } from '@/components/layout/PageLayout'
import { myToast } from '@/components/feedback/toast'
import { TagEditor } from '@/features/tags/TagEditor'
import { EmptyState } from '@/components/layout/EmptyState'
import { ContributeButton } from '@/features/recipes/components/ContributeButton'
import { NewRecipeButton } from '@/features/recipes/components/NewRecipeButton'
import { TopBarSearchSelect } from '@/features/recipes/components/TopBarSearchSelect'
import { useRecipes } from '@/features/recipes/hooks/use-recipes'
import { useRecipeSelection } from '@/features/recipes/hooks/use-recipe-selection'
import { useRecipeMutations } from '@/features/recipes/hooks/use-recipe-mutations'
import { useTags } from '@/features/tags/use-tags'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { useFeatures } from '@/hooks/use-features'
import { usePageTitle } from '@/hooks/use-page-title'
import { useViewPreferences } from '@/hooks/use-view-preferences'
import { searchRecipes, type ContentMatch } from '@/features/recipes/lib/search'
import { usePageOwner } from '@/hooks/use-page-owner'
import { getUserUrl } from '@/lib/urls'
import { ApiError } from '@/lib/api'
import NotFoundPage from '@/app/NotFoundPage'
import { OwnerHeading } from '@/features/recipes/components/OwnerHeading'
import type { Recipe, RecipeStatus, Tag } from '@shared/types'

export default function HomePage() {
  const t = useTranslations('HomePage')
  const tNav = useTranslations('Navigation')
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const { handle, isOwn } = usePageOwner()
  const { archive: archiveEnabled } = useFeatures()

  const {
    sort: sortOption,
    layout: selectedLayout,
    gridCols: layoutGridCols,
    status: statusFilter,
  } = useViewPreferences()

  const tagParam = searchParams.get('tag')?.split(',')
  const { tags: filterTags, loading: tagsLoading } = useTags({ ids: tagParam })
  // Ids of deleted tags would match no recipe and show no chip to remove, so only filter by known tags.
  // useTags returns every tag when no ids are given, so skip it when the URL has no tag filter.
  const activeTagIds = !tagParam
    ? undefined
    : tagsLoading
      ? tagParam
      : filterTags.map((tag) => tag.id)
  // The search lives in the URL, so coming back from a recipe or the editor restores it
  const searchQuery = searchParams.get('q') ?? ''
  const setSearchQuery = (value: string) =>
    setSearchParams(
      (params) => {
        const next = new URLSearchParams(params)
        if (value) next.set('q', value)
        else next.delete('q')
        return next
      },
      { replace: true }
    )
  const deferredSearchQuery = useDeferredValue(searchQuery)
  const searchTerm = deferredSearchQuery.trim()
  const searching = searchTerm !== ''
  // A search looks through every recipe the visitor may see, so the tag and status filters step aside
  const {
    recipes,
    loading: recipesLoading,
    error: recipesError,
  } = useRecipes({
    sort: sortOption,
    archived: false,
    tags: searching ? undefined : activeTagIds,
    status: !isOwn ? undefined : searching || statusFilter === 'all' ? undefined : statusFilter,
  })
  // Search results read best as a single column, whatever layout the visitor picked for browsing
  const layout = searching ? 'list' : selectedLayout
  const filtersActive = Boolean(tagParam) || (isOwn && statusFilter !== 'all')
  usePageTitle(
    tagParam && filterTags?.length
      ? t('taggedTitle', { tags: filterTags.map((tag) => tag.displayName).join(', ') })
      : tNav('recipes')
  )
  const { updateRecipes, deleteRecipes } = useRecipeMutations()
  const { confirmDelete } = useConfirmDialog()

  const { selection, select, selectAll, clear, topBarMode } = useRecipeSelection()
  const searchResults = useMemo(() => searchRecipes(recipes, searchTerm), [recipes, searchTerm])
  const { readyTitleMatches, developmentTitleMatches, contentMatches } = searchResults

  const filteredRecipes = useMemo(
    () =>
      searching
        ? [
            ...readyTitleMatches,
            ...developmentTitleMatches,
            ...contentMatches.map(({ recipe }) => recipe),
          ]
        : recipes,
    [searching, recipes, readyTitleMatches, developmentTitleMatches, contentMatches]
  )

  const renderCard = (recipe: Recipe, contentMatches?: ContentMatch[]) => (
    <motion.div
      key={recipe.id}
      className="h-full"
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15, ease: 'easeOut' }}
    >
      <RecipeCard
        highlight={searchTerm}
        contentMatches={contentMatches}
        selectionMode={selection.length > 0}
        tags={recipe.tags}
        recipeData={recipe}
        isSelected={selection.includes(recipe.id)}
        onSelect={isOwn ? select : undefined}
      />
    </motion.div>
  )

  const handleTagFilterChange = (newTags: Tag[]) => {
    if (!newTags.length) {
      navigate(getUserUrl(handle), { replace: true })
      return
    }

    const tagIdList = newTags.map((t) => t.id).join(',')
    navigate(`${getUserUrl(handle)}?tag=${tagIdList}`, { replace: true })
  }

  const handleArchiveSelectedRecipes = () => {
    updateRecipes.mutate(
      { ids: selection, data: { archived: true } },
      {
        onSuccess: () => {
          myToast({
            message: t('archivedItems', { count: selection.length }),
            action: {
              label: t('undo'),
              onClick: () =>
                updateRecipes.mutate({
                  ids: selection,
                  data: { archived: false },
                }),
            },
          })
          clear()
        },
      }
    )
  }

  // Without the archive, deleting is how a recipe leaves the list
  const handleDeleteSelectedRecipes = async () => {
    const confirmed = await confirmDelete({
      name: t('deleteSelection', { count: selection.length }),
    })
    if (!confirmed) return
    deleteRecipes.mutate(selection, {
      onSuccess: (ids) => {
        myToast({ message: t('deletedItems', { count: ids.length }) })
        clear()
      },
    })
  }

  const handleSetStatusSelectedRecipes = (status: RecipeStatus) => {
    updateRecipes.mutate(
      { ids: selection, data: { status } },
      {
        onSuccess: () => {
          myToast({ message: t('statusChanged', { count: selection.length, status }) })
          clear()
        },
      }
    )
  }

  // A /u/ page for a handle nobody has
  if (recipesError instanceof ApiError && recipesError.status === 404) return <NotFoundPage />

  return (
    <PageShell
      hideSidebarToggleMobile={topBarMode === 'select'}
      sidebarPath="/"
      mainClassName="w-full min-w-0 mt-14"
      topBarContent={
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <TopBarSearchSelect
              mode={topBarMode}
              searchQuery={searchQuery}
              onSearchQueryChange={setSearchQuery}
              onClearSelection={() => clear()}
              selectionLength={selection.length}
              selectActions={[
                {
                  icon: <ListChecks />,
                  tooltip: t('selectAll'),
                  onClick: () => selectAll(filteredRecipes.map((r) => r.id)),
                  disabled: selection.length === filteredRecipes.length,
                },
              ]}
              moreActions={[
                {
                  icon: <Hammer />,
                  label: t('markDevelopment'),
                  onClick: () => handleSetStatusSelectedRecipes('development'),
                },
                {
                  icon: <CircleCheck />,
                  label: t('markReady'),
                  onClick: () => handleSetStatusSelectedRecipes('ready_public'),
                },
                archiveEnabled
                  ? {
                      icon: <Archive />,
                      label: t('archive'),
                      onClick: handleArchiveSelectedRecipes,
                    }
                  : {
                      icon: <Trash2 />,
                      label: t('delete'),
                      onClick: handleDeleteSelectedRecipes,
                    },
              ]}
            />
          </div>
          {topBarMode === 'search' && (
            <>
              <ContributeButton />
              <NewRecipeButton />
            </>
          )}
        </div>
      }
    >
      <AnimatePresence initial={false}>
        {tagParam && (
          <motion.div
            key="tag-filter"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <TagEditor
              label={t('filter')}
              buttonLabel={t('selectTag')}
              tags={filterTags}
              onTagChange={handleTagFilterChange}
              className={`m-auto p-3 pb-0 w-full ${layout === 'list' ? 'max-w-2xl' : 'max-w-7xl'}`}
            />
          </motion.div>
        )}
        {searching && filtersActive && (
          <motion.p
            key="searching-all"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            className={`m-auto px-3 pt-3 w-full overflow-hidden text-sm text-muted-foreground ${layout === 'list' ? 'max-w-2xl' : 'max-w-7xl'}`}
          >
            {t('searchingAll')}
          </motion.p>
        )}
      </AnimatePresence>
      <OwnerHeading />
      <PageLayout variant={layout} maxCols={layoutGridCols} loading={recipesLoading}>
        {filteredRecipes.length > 0 ? (
          <AnimatePresence mode="popLayout" initial={false}>
            {searching
              ? [
                  ...readyTitleMatches.map((recipe) => renderCard(recipe)),
                  ...developmentTitleMatches.map((recipe) => renderCard(recipe)),
                  ...contentMatches.map(({ recipe, matches }) => renderCard(recipe, matches)),
                ]
              : recipes.map((recipe) => renderCard(recipe))}
          </AnimatePresence>
        ) : (
          <EmptyState
            className="animate-in fade-in-0 duration-150 motion-reduce:animate-none"
            title={
              searching
                ? t('noSearchResults')
                : t(statusFilter === 'all' ? 'emptyTitle' : 'emptyFilteredTitle')
            }
            description={
              searching
                ? t('noSearchResultsDescription')
                : t(statusFilter === 'all' ? 'emptyDescription' : 'emptyFilteredDescription')
            }
            icon={BookOpenText}
            action={
              isOwn &&
              !searching && (
                <Button asChild>
                  <Link to="/r/new" viewTransition className="inline-flex items-center gap-2">
                    <FilePlus /> {tNav('new-recipe-button')}
                  </Link>
                </Button>
              )
            }
          />
        )}
      </PageLayout>
    </PageShell>
  )
}
