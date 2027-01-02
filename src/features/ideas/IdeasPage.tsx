import { useId, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslations } from 'use-intl'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { ArrowUpDown, Check, Lightbulb } from 'lucide-react'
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
import { IdeaCard } from './IdeaCard'
import { SortableItem } from '@/components/inputs/SortableItem'
import { IconButton } from '@/components/inputs/IconButton'
import { Loader } from '@/components/layout/Loader'
import { PageLayout } from '@/components/layout/PageLayout'
import { myToast } from '@/components/feedback/toast'
import { Input } from '@/components/ui/input'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { useIdeaMutations, useIdeas } from './use-ideas'
import type { FromIdeaState, Idea } from '@shared/types'
import { getRecipeEditUrl } from '@/lib/urls'
import { usePageTitle } from '@/hooks/use-page-title'

export default function IdeasPage() {
  const t = useTranslations('IdeasPage')
  usePageTitle(t('title'))
  const tConfirm = useTranslations('ConfirmDialog')
  const navigate = useNavigate()
  const { ideas, loading } = useIdeas()
  const { createIdea, updateIdea, deleteIdea, reorderIdeas, developIdea } = useIdeaMutations()
  const { confirm, confirmDelete } = useConfirmDialog()
  const [draft, setDraft] = useState('')
  // The idea being edited, if any
  const [editingId, setEditingId] = useState<string | null>(null)
  const [reordering, setReordering] = useState(false)
  const dndId = useId()
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const handleReorderToggle = () => {
    setEditingId(null)
    setReordering((current) => !current)
  }

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const ids = ideas.map((idea) => idea.id)
    reorderIdeas.mutate(
      arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id)))
    )
  }

  const handleAdd = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const title = draft.trim()
    if (title === '') return
    // Closes the mobile keyboard
    const input = event.currentTarget.elements[0]
    if (input instanceof HTMLElement) input.blur()
    // Clear right away so the next idea can be typed. Put the text back if it fails.
    setDraft('')
    createIdea.mutate(
      { title },
      {
        // Open the new idea for editing, so its notes can be added right away
        onSuccess: (idea) => setEditingId(idea.id),
        onError: () => {
          setDraft((current) => current || title)
          myToast({ message: t('saveFailed') })
        },
      }
    )
  }

  const handleDelete = async (id: string, title: string) => {
    if (await confirmDelete({ name: title })) deleteIdea.mutate(id)
  }

  // The idea becomes a recipe in development and opens in the editor. Closing the editor
  // before anything is saved undoes this, which is why the idea travels along in the state.
  const handleDevelop = async (idea: Idea, index: number) => {
    const confirmed = await confirm({
      title: t('developTitle', { title: idea.title }),
      description: t('developDescription'),
      confirmText: t('startDeveloping'),
      cancelText: tConfirm('cancelButton'),
    })
    if (!confirmed) return
    developIdea.mutate(idea.id, {
      onSuccess: (recipe) => {
        const state: FromIdeaState = { fromIdea: { idea, index } }
        navigate(getRecipeEditUrl(recipe.id), { state, viewTransition: true })
      },
      onError: () => myToast({ message: t('developFailed') }),
    })
  }

  return (
    <EditorOnly>
      <PageShell
        sidebarPath="/ideas"
        topBarContent={
          <div className="flex items-center justify-between">
            <span className="mr-4 font-bold">{t('title')}</span>
            {ideas.length > 1 && (
              <IconButton
                icon={reordering ? <Check /> : <ArrowUpDown />}
                tooltip={reordering ? t('doneReordering') : t('reorder')}
                isActive={reordering}
                onClick={handleReorderToggle}
              />
            )}
          </div>
        }
      >
        <PageLayout className="gap-3">
          {reordering ? (
            <p className="px-1 text-sm text-muted-foreground">{t('reorderHint')}</p>
          ) : (
            <form onSubmit={handleAdd}>
              <Input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && !e.nativeEvent.isComposing) e.currentTarget.blur()
                }}
                placeholder={t('quickAddPlaceholder')}
                aria-label={t('quickAddLabel')}
                autoComplete="off"
                enterKeyHint="done"
              />
            </form>
          )}

          {loading ? (
            <Loader />
          ) : ideas.length === 0 ? (
            <EmptyState
              icon={Lightbulb}
              title={t('emptyTitle')}
              description={t('emptyDescription')}
            />
          ) : (
            <MotionConfig reducedMotion="user">
              <DndContext
                id={dndId}
                sensors={sensors}
                modifiers={[restrictToVerticalAxis, restrictToParentElement]}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={ideas.map((idea) => idea.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="grid grid-cols-1 gap-3">
                    {/* No entrance animation for the ideas already there when the page opens */}
                    <AnimatePresence initial={false}>
                      {ideas.map((idea, index) => (
                        <SortableItem
                          key={idea.id}
                          id={idea.id}
                          reordering={reordering}
                          handleLabel={t('dragHandle')}
                        >
                          {(handle) => (
                            // layout="position" slides cards to their new place without stretching them.
                            // Dragging moves them itself, so it is off while reordering.
                            <motion.div
                              layout={reordering ? false : 'position'}
                              initial={{ opacity: 0, y: 12, scale: 0.98 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.96 }}
                              transition={{ duration: 0.2, ease: 'easeOut' }}
                            >
                              <IdeaCard
                                idea={idea}
                                rank={index + 1}
                                handle={handle}
                                busy={developIdea.isPending}
                                editing={editingId === idea.id}
                                onEditingChange={(editing) =>
                                  setEditingId(editing ? idea.id : null)
                                }
                                onSave={(data) =>
                                  updateIdea.mutate(
                                    { id: idea.id, ...data },
                                    { onError: () => myToast({ message: t('saveFailed') }) }
                                  )
                                }
                                onDelete={() => handleDelete(idea.id, idea.title)}
                                onDevelop={() => handleDevelop(idea, index)}
                              />
                            </motion.div>
                          )}
                        </SortableItem>
                      ))}
                    </AnimatePresence>
                  </div>
                </SortableContext>
              </DndContext>
            </MotionConfig>
          )}
        </PageLayout>
      </PageShell>
    </EditorOnly>
  )
}
