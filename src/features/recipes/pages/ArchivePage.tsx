import { useState } from 'react'
import { useTranslations } from 'use-intl'
import { Archive, ArchiveRestore, Trash2, BookOpenText, ListChecks } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { Button } from '@/components/ui/button'
import { Link } from 'react-router-dom'
import { PageShell } from '@/app/layout/PageShell'
import { PageLayout } from '@/components/layout/PageLayout'
import { RecipeCard } from '@/features/recipes/components/RecipeCard'
import { myToast } from '@/components/feedback/toast'
import { EmptyState } from '@/components/layout/EmptyState'
import { TopBarSearchSelect } from '@/features/recipes/components/TopBarSearchSelect'
import { useRecipes } from '@/features/recipes/hooks/use-recipes'
import { useRecipeSelection } from '@/features/recipes/hooks/use-recipe-selection'
import { useRecipeMutations } from '@/features/recipes/hooks/use-recipe-mutations'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { useViewPreferences } from '@/hooks/use-view-preferences'
import type { Recipe } from '@shared/types'
import { useSession } from '@/app/providers/SessionProvider'
import { usePageTitle } from '@/hooks/use-page-title'

export default function ArchivePage() {
  const t = useTranslations('ArchivePage')
  usePageTitle(t('title'))
  const { signedIn } = useSession()
  const { layout: selectedLayout } = useViewPreferences()
  const { recipes, loading: recipesLoading } = useRecipes({ archived: true })
  const { updateRecipes, deleteRecipes } = useRecipeMutations()
  const { confirmDelete } = useConfirmDialog()

  const { selection, select, selectAll, clear, topBarMode } = useRecipeSelection()
  const [searchQuery, setSearchQuery] = useState<string>('')

  const handleUnarchive = () => {
    updateRecipes.mutate(
      { ids: selection, data: { archived: false } },
      {
        onSuccess: () => {
          clear()
        },
      }
    )
  }

  const handleBulkDelete = async () => {
    if (selection.length === 0) return
    // Reuse confirm dialog; show count in name
    const confirmed = await confirmDelete({ name: `${selection.length} item(s)` })
    if (!confirmed) return
    deleteRecipes.mutate(selection, {
      onSuccess: (ids) => {
        myToast({
          message: `${ids.length} recipe${ids.length === 1 ? '' : 's'} deleted`,
        })
        clear()
      },
    })
  }

  return (
    <PageShell
      hideSidebarToggleMobile={topBarMode === 'select'}
      sidebarPath="/archive"
      mainClassName="w-full min-w-0 mt-14"
      topBarContent={
        <TopBarSearchSelect
          mode={topBarMode}
          searchQuery={searchQuery}
          onSearchQueryChange={(newValue) => setSearchQuery(newValue)}
          sections={[]}
          onClearSelection={() => clear()}
          selectionLength={selection.length}
          selectActions={[
            {
              icon: <ListChecks />,
              tooltip: t('selectAll'),
              onClick: () => selectAll(recipes.map((r) => r.id)),
              disabled: selection.length === recipes.length,
            },
            {
              icon: <ArchiveRestore />,
              tooltip: t('restore'),
              onClick: handleUnarchive,
            },
            {
              icon: <Trash2 />,
              tooltip: t('delete'),
              onClick: handleBulkDelete,
            },
          ]}
        />
      }
    >
      <PageLayout variant={selectedLayout} loading={recipesLoading}>
        {recipes.length === 0 && (
          <EmptyState
            className="animate-in fade-in-0 duration-150 motion-reduce:animate-none"
            title={t('emptyTitle')}
            description={t('emptyDescription')}
            icon={Archive}
            action={
              <Button asChild>
                <Link to="/" className="inline-flex items-center gap-2">
                  <BookOpenText /> {t('emptyCta')}
                </Link>
              </Button>
            }
          />
        )}
        <AnimatePresence mode="popLayout" initial={false}>
          {recipes.map((recipe: Recipe) => (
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
                selectionMode={selection.length > 0}
                recipeData={recipe}
                tags={recipe.tags}
                isSelected={selection.includes(recipe.id)}
                onSelect={signedIn ? select : undefined}
                archivedMode
              />
            </motion.div>
          ))}
        </AnimatePresence>
      </PageLayout>
    </PageShell>
  )
}
