import { useMemo, useRef } from 'react'
import { useTranslations } from 'use-intl'
import { X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { IconButton } from '@/components/inputs/IconButton'
import { cn } from '@/lib/utils'
import { sortTags, type Tag } from '@shared/types'
import { TagPicker } from './TagPicker'

type TagEditorProps = {
  tags: Tag[]
  onTagChange: (tags: Tag[]) => void
  label: string
  buttonLabel: string
  /** Title read out for the phone dialog. Defaults to the button label. */
  dialogTitle?: string
  className?: string
  /** Allow creating new tags (only on new recipe form). */
  allowCreate?: boolean
  /** Show the add button as a full-width ghost row, matching the other form sections. */
  fullWidthButton?: boolean
  /** Smaller chips and button, with the label read out but not shown, for a filter row. */
  compact?: boolean
}

export function TagEditor({
  tags,
  onTagChange,
  label,
  buttonLabel,
  dialogTitle,
  className,
  allowCreate = false,
  fullWidthButton = false,
  compact = false,
}: TagEditorProps) {
  const t = useTranslations('TagActions')

  // A tag can be created while another change lands, so add to the latest list, not a captured one.
  const tagsRef = useRef(tags)
  tagsRef.current = tags

  const selectedIds = useMemo(() => new Set(tags.map((tag) => tag.id)), [tags])

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <Label className={cn(compact && 'sr-only')}>{label}</Label>
      <div className="flex flex-wrap gap-2">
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
              <Badge
                className={cn(
                  'flex rounded-3xl gap-1 text-sm',
                  compact ? 'pl-3 pr-1 h-8' : 'pl-5 pr-2 h-9'
                )}
                variant="outline"
              >
                {tag.displayName}
                <IconButton
                  icon={<X />}
                  tooltip={t('removeFromRecipe')}
                  iconSize="small"
                  onClick={() => onTagChange(tags.filter((other) => other.id !== tag.id))}
                />
              </Badge>
            </motion.div>
          ))}
        </AnimatePresence>
        <TagPicker
          selectedIds={selectedIds}
          onPick={(tag) => onTagChange(sortTags([...tagsRef.current, tag]))}
          buttonLabel={buttonLabel}
          dialogTitle={dialogTitle}
          allowCreate={allowCreate}
          fullWidth={fullWidthButton}
          compact={compact}
        />
      </div>
    </div>
  )
}
