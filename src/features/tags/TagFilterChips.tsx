import { useMemo, useRef } from 'react'
import { useTranslations } from 'use-intl'
import { Plus, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { sortTags, type Tag } from '@shared/types'
import { TagPicker } from './TagPicker'

type TagFilterChipsProps = {
  tags: Tag[]
  onTagChange: (tags: Tag[]) => void
  className?: string
}

/** The tags a list is filtered by, as small chips with a quiet button to add another. */
export function TagFilterChips({ tags, onTagChange, className }: TagFilterChipsProps) {
  const t = useTranslations('TagActions')

  // A tag can be picked while another change lands, so add to the latest list, not a captured one.
  const tagsRef = useRef(tags)
  tagsRef.current = tags

  const selectedIds = useMemo(() => new Set(tags.map((tag) => tag.id)), [tags])

  return (
    <div
      role="group"
      aria-label={t('filterTags')}
      className={cn('flex flex-wrap items-center gap-2', className)}
    >
      <AnimatePresence initial={false}>
        {tags.map((tag) => (
          <motion.div
            key={tag.id}
            layout
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
          >
            <button
              type="button"
              aria-label={`${t('removeTag')}: ${tag.displayName}`}
              onClick={() => onTagChange(tags.filter((other) => other.id !== tag.id))}
              className="group flex h-7 items-center gap-1 rounded-full bg-secondary pl-3 pr-2 text-sm text-secondary-foreground transition-colors hover:bg-secondary/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {tag.displayName}
              <X aria-hidden className="size-3.5 opacity-60 group-hover:opacity-100" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
      <TagPicker
        selectedIds={selectedIds}
        onPick={(tag) => onTagChange(sortTags([...tagsRef.current, tag]))}
        buttonLabel={t('addTag')}
        allowCreate={false}
        trigger={
          <Button
            type="button"
            variant="ghost"
            size="sm"
            role="combobox"
            className="h-7 gap-1 px-2 font-normal text-muted-foreground hover:bg-transparent hover:text-foreground"
          >
            <Plus />
            {t('addTag')}
          </Button>
        }
      />
    </div>
  )
}
