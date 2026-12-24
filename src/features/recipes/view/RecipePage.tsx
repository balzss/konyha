import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpenText, FileQuestion } from 'lucide-react'
import { useLocale, useTranslations } from 'use-intl'
import { PageShell } from '@/app/layout/PageShell'
import { PageLayout } from '@/components/layout/PageLayout'
import { Loader } from '@/components/layout/Loader'
import { EmptyState } from '@/components/layout/EmptyState'
import { Button } from '@/components/ui/button'
import { BackButton } from '@/components/layout/BackButton'
import { RelativeTime } from '@/components/feedback/RelativeTime'
import { useRecipe } from '@/features/recipes/hooks/use-recipe'
import { useIsRecipeOwner } from '@/features/recipes/hooks/use-is-recipe-owner'
import { useGoBack } from '@/hooks/use-go-back'
import { InstructionList } from './InstructionList'
import { IngredientList } from './IngredientList'
import { LinkifiedText } from '@/components/layout/LinkifiedText'
import { RecipeHeader } from './RecipeHeader'
import { RecipeTopBar } from './RecipeTopBar'
import { usePageTitle } from '@/hooks/use-page-title'

// Timestamps written moments apart (e.g. create then save) read the same as relative times
const isSameMinute = (a: Date | string, b: Date | string) =>
  Math.abs(new Date(a).getTime() - new Date(b).getTime()) < 60_000

type RecipePageProps = {
  recipeId: string
}

export default function RecipePage({ recipeId }: RecipePageProps) {
  const [factor, setFactor] = useState(1)
  const [scaleOpen, setScaleOpen] = useState(false)
  const [titleEl, setTitleEl] = useState<HTMLHeadingElement | null>(null)
  const [titleOffscreen, setTitleOffscreen] = useState(false)

  const handleGoBack = useGoBack()
  const t = useTranslations('RecipeView')
  const separator = useLocale() === 'hu' ? ',' : '.'

  const { recipe, loading } = useRecipe(recipeId)
  usePageTitle(recipe?.title)

  const isOwner = useIsRecipeOwner(recipe ?? {})

  // Show the top bar title only once the main title has scrolled under the top bar (h-14 = 56px)
  useEffect(() => {
    if (!titleEl) return
    const observer = new IntersectionObserver(
      ([entry]) => setTitleOffscreen(!entry.isIntersecting),
      { rootMargin: '-56px 0px 0px 0px' }
    )
    observer.observe(titleEl)
    return () => observer.disconnect()
  }, [titleEl])

  if (loading) {
    return (
      <PageShell hideSidebarToggleMobile topBarContent={<BackButton onClick={handleGoBack} />}>
        <PageLayout>
          <Loader />
        </PageLayout>
      </PageShell>
    )
  }

  if (!recipe) {
    return (
      <PageShell
        hideSidebarToggleMobile
        topBarContent={
          <div className="flex items-center gap-2">
            <BackButton onClick={handleGoBack} />
          </div>
        }
      >
        <PageLayout>
          <EmptyState
            icon={FileQuestion}
            title={t('recipeNotFound')}
            description={t('recipeNotFoundDesc')}
            action={
              <Button asChild>
                <Link to="/" className="inline-flex items-center gap-2">
                  <BookOpenText /> {t('backToHome')}
                </Link>
              </Button>
            }
          />
        </PageLayout>
      </PageShell>
    )
  }

  return (
    <PageShell
      hideSidebarToggleMobile
      owner={recipe.owner?.handle}
      topBarContent={
        <RecipeTopBar
          recipe={recipe}
          titleOffscreen={titleOffscreen}
          onBack={handleGoBack}
          onOpenScale={() => setScaleOpen(true)}
        />
      }
    >
      <PageLayout>
        <RecipeHeader
          recipe={recipe}
          factor={factor}
          separator={separator}
          onOpenScale={() => setScaleOpen(true)}
          titleRef={setTitleEl}
        />
        <IngredientList
          groups={recipe.ingredients ?? []}
          factor={factor}
          separator={separator}
          onFactorChange={setFactor}
          scaleOpen={scaleOpen}
          onScaleOpenChange={setScaleOpen}
        />
        <InstructionList instructions={recipe.instructions ?? []} />
        {isOwner && recipe.notes.length > 0 && (
          <div className="flex flex-col gap-1">
            <h2 className="text-xl text-muted-foreground mt-4">{t('notes')}</h2>
            <ul className="flex flex-col gap-2 ml-4 list-disc text-md leading-6">
              {recipe.notes.map((note, index) => (
                <li key={index}>
                  <LinkifiedText text={note} />
                </li>
              ))}
            </ul>
          </div>
        )}
        {isOwner && (
          <div className="mt-6 text-xs italic text-muted-foreground">
            {recipe.updatedAt && !isSameMinute(recipe.createdAt, recipe.updatedAt) && (
              <span>
                {t('modified')}: <RelativeTime date={recipe.updatedAt} />
                &nbsp;·&nbsp;
              </span>
            )}
            {recipe.createdAt && (
              <span className="mt-1">
                {t('created')}: <RelativeTime date={recipe.createdAt} />
              </span>
            )}
          </div>
        )}
      </PageLayout>
    </PageShell>
  )
}
