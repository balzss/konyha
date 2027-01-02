import { useTranslations } from 'use-intl'
import { GripVertical } from 'lucide-react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'

type SortableIdeaProps = {
  id: string
  /** Turns the handle on. Otherwise the card can't be dragged and gets no handle. */
  reordering: boolean
  /** Gets the grab handle to show in place of the rank, or nothing while not reordering */
  children: (handle: React.ReactNode) => React.ReactNode
}

/** Makes an idea card draggable by a handle. */
export function SortableIdea({ id, reordering, children }: SortableIdeaProps) {
  const t = useTranslations('IdeasPage')
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition } =
    useSortable({ id, disabled: !reordering })

  const style: React.CSSProperties = {}
  if (transform) {
    // Translate only: the sorting strategy's scale would stretch cards of different heights
    style.transform = CSS.Translate.toString(transform)
    style.zIndex = 1000
    style.position = 'relative'
  }
  if (transition && transform) style.transition = transition

  const handle = reordering ? (
    <button
      type="button"
      ref={setActivatorNodeRef}
      aria-label={t('dragHandle')}
      className="relative flex w-6 shrink-0 cursor-grab touch-none justify-center text-muted-foreground after:absolute after:-inset-2 after:content-[''] active:cursor-grabbing"
      {...attributes}
      {...listeners}
    >
      <GripVertical size={16} />
    </button>
  ) : null

  return (
    <div ref={setNodeRef} style={style}>
      {children(handle)}
    </div>
  )
}
