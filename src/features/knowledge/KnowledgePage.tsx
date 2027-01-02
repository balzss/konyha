import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslations } from 'use-intl'
import {
  ArrowUpDown,
  BookOpen,
  Check,
  StickyNotePlus,
  Search,
  SearchX,
  TriangleAlert,
} from 'lucide-react'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { restrictToParentElement, restrictToVerticalAxis } from '@dnd-kit/modifiers'
import { PageShell } from '@/app/layout/PageShell'
import { EditorOnly } from '@/components/layout/EditorOnly'
import { EmptyState } from '@/components/layout/EmptyState'
import { Loader } from '@/components/layout/Loader'
import { PageLayout } from '@/components/layout/PageLayout'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/inputs/IconButton'
import { SortableItem } from '@/components/inputs/SortableItem'
import { TextInput } from '@/components/inputs/TextInput'
import { usePageTitle } from '@/hooks/use-page-title'
import { KnowledgeCard } from './KnowledgeCard'
import { searchEntries } from './knowledge-search'
import { useKnowledge, useKnowledgeMutations } from './use-knowledge'

export default function KnowledgePage() {
  const t = useTranslations('KnowledgePage')
  usePageTitle(t('title'))
  const { entries, loading, error } = useKnowledge()
  const { reorderEntries } = useKnowledgeMutations()
  const [query, setQuery] = useState('')
  const [reordering, setReordering] = useState(false)
  const dndId = useId()
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )
  const results = searchEntries(entries, query)

  // The whole list is reordered, so a search that hides some of it is cleared
  const handleReorderToggle = () => {
    setQuery('')
    setReordering((current) => !current)
  }

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const ids = entries.map((entry) => entry.id)
    reorderEntries.mutate(
      arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id)))
    )
  }

  return (
    <EditorOnly>
      <PageShell
        sidebarPath="/knowledge"
        topBarContent={
          <div className="flex w-full items-center gap-2">
            <div className="relative ml-1 flex min-w-0 max-w-2xl flex-1 items-center">
              <TextInput
                placeholder={t('searchPlaceholder')}
                aria-label={t('searchLabel')}
                clearable
                icon={Search}
                value={query}
                onValueChange={(_e, value) => setQuery(value)}
                type="search"
                disabled={reordering}
              />
            </div>
            <span className="mr-auto" />
            {entries.length > 1 && (
              <IconButton
                icon={reordering ? <Check /> : <ArrowUpDown />}
                tooltip={reordering ? t('doneReordering') : t('reorder')}
                isActive={reordering}
                onClick={handleReorderToggle}
              />
            )}
            <Button asChild variant="secondary" className="shrink-0 font-bold">
              <Link to="/knowledge/new" viewTransition aria-label={t('newEntry')}>
                <StickyNotePlus />
                <span className="hidden sm:inline">{t('newEntry')}</span>
              </Link>
            </Button>
          </div>
        }
      >
        <PageLayout className="gap-3">
          {error && entries.length === 0 ? (
            <EmptyState
              icon={TriangleAlert}
              title={t('loadFailedTitle')}
              description={t('loadFailedDescription')}
            />
          ) : loading ? (
            <Loader />
          ) : entries.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title={t('emptyTitle')}
              description={t('emptyDescription')}
            />
          ) : results.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title={t('noResultsTitle')}
              description={t('noResultsDescription')}
            />
          ) : (
            <>
              {reordering && (
                <p className="px-1 text-sm text-muted-foreground">{t('reorderHint')}</p>
              )}
              <DndContext
                id={dndId}
                sensors={sensors}
                modifiers={[restrictToVerticalAxis, restrictToParentElement]}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={results.map(({ entry }) => entry.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="flex flex-col gap-3">
                    {results.map((match) => (
                      <SortableItem
                        key={match.entry.id}
                        id={match.entry.id}
                        reordering={reordering}
                        handleLabel={t('dragHandle')}
                      >
                        {(handle) => <KnowledgeCard match={match} query={query} handle={handle} />}
                      </SortableItem>
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            </>
          )}
        </PageLayout>
      </PageShell>
    </EditorOnly>
  )
}
