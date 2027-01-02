import { useRef, useState } from 'react'
import { useTranslations } from 'use-intl'
import { Check, EllipsisVertical, Hammer, Pencil, Trash2 } from 'lucide-react'
import { Card } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { IconButton } from '@/components/inputs/IconButton'
import { SortableList } from '@/components/inputs/SortableList'
import { LinkifiedText } from '@/components/layout/LinkifiedText'
import type { Idea } from '@shared/types'

type IdeaCardProps = {
  idea: Idea
  /** Place in the list, starting at 1 */
  rank: number
  /** Takes the place of the rank while the list is being reordered */
  handle?: React.ReactNode
  busy?: boolean
  /** Shows the title and notes as fields */
  editing: boolean
  onEditingChange: (editing: boolean) => void
  onSave: (data: { title: string; notes: string[] }) => void
  onDelete: () => void
  onDevelop: () => void
}

const cleanNotes = (notes: string[]) => notes.filter((note) => note.trim() !== '')

/**
 * One idea: a title and a list of notes, with their links, and the actions. While editing, the
 * card keeps its own copy of the text and saves when a field loses focus or a note is added,
 * removed or moved.
 */
export function IdeaCard({
  idea,
  rank,
  handle,
  busy = false,
  editing,
  onEditingChange,
  onSave,
  onDelete,
  onDevelop,
}: IdeaCardProps) {
  const t = useTranslations('IdeasPage')
  const [title, setTitle] = useState(idea.title)
  const [notes, setNotes] = useState(idea.notes)
  const saved = useRef(JSON.stringify({ title: idea.title, notes: cleanNotes(idea.notes) }))

  const save = (nextTitle: string, nextNotes: string[]) => {
    // An idea needs a title. Put the last saved one back instead of saving a blank.
    const trimmed = nextTitle.trim()
    if (trimmed === '') {
      setTitle(idea.title)
      return
    }
    const data = { title: trimmed, notes: cleanNotes(nextNotes) }
    const serialized = JSON.stringify(data)
    if (serialized === saved.current) return
    saved.current = serialized
    onSave(data)
  }

  // Typing changes one note and nothing else. Wait for blur to save those.
  const handleNotesChange = (next: string[]) => {
    const isTyping =
      next.length === notes.length && next.filter((note, i) => note !== notes[i]).length === 1
    setNotes(next)
    if (!isTyping) save(title, next)
  }

  return (
    <Card className="flex flex-col gap-2 p-3 sm:p-4">
      <div className="flex items-center gap-2">
        {handle ?? (
          <span className="w-6 shrink-0 text-center text-sm font-semibold text-muted-foreground">
            {rank}
          </span>
        )}
        {editing ? (
          <Input
            value={title}
            aria-label={t('titleLabel')}
            autoComplete="off"
            className="h-9 flex-1 border-0 px-1 text-lg font-semibold shadow-none focus-visible:ring-1"
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => save(title, notes)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && !e.nativeEvent.isComposing) e.currentTarget.blur()
            }}
          />
        ) : (
          <h2 className="min-w-0 flex-1 px-1 py-1 text-lg font-semibold break-words">
            {idea.title}
          </h2>
        )}
      </div>

      {editing && (
        <SortableList
          addItemLabel={t('addNote')}
          items={notes}
          onItemsChange={handleNotesChange}
          onItemBlur={(items) => save(title, items)}
          multiLine
          removeEmptyOnBlur
        />
      )}

      {!editing && (
        <ul className="flex flex-col gap-1 pl-8">
          {idea.notes.length === 0 ? (
            <li className="text-sm text-muted-foreground">{t('noNotes')}</li>
          ) : (
            idea.notes.map((note, index) => (
              <li key={index} className="ml-4 list-disc break-words whitespace-pre-wrap">
                <LinkifiedText text={note} />
              </li>
            ))
          )}
        </ul>
      )}

      <div className="flex flex-wrap items-center justify-end">
        <IconButton
          icon={editing ? <Check /> : <Pencil />}
          tooltip={editing ? t('doneEditing') : t('edit')}
          aria-label={editing ? t('doneEditing') : t('edit')}
          onClick={() => onEditingChange(!editing)}
        />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <IconButton icon={<EllipsisVertical />} tooltip={t('moreOptions')} />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem disabled={busy} onClick={onDevelop}>
              <Hammer className="mr-2 h-4 w-4" />
              {t('startDeveloping')}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onDelete}>
              <Trash2 className="mr-2 h-4 w-4" />
              {t('delete')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </Card>
  )
}
