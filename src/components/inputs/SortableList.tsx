import React, { useId, useState, useEffect, useRef } from 'react'
import { AnimatePresence } from 'motion/react'
import { nanoid } from 'nanoid'
import { cn } from '@/lib/utils'
import { Plus } from 'lucide-react'
import { Label } from '@/components/ui/label'
import { QuietButton } from '@/components/inputs/QuietButton'
import {
  DndContext,
  DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { restrictToParentElement } from '@dnd-kit/modifiers'
import { SortableInput } from './SortableInput'

type ListItem = {
  id: string
  value: string
  autoFocus?: boolean
  noAnimate?: boolean
}

type SortableListProps = {
  label?: string
  /** Keeps the add button's side padding while the list is empty, for lists with nothing above them to line up with. */
  indentWhenEmpty?: boolean
  addItemLabel: string
  items: string[]
  onItemsChange: (newItems: string[]) => void
  onItemBlur?: (items: string[]) => void
  className?: string
  multiLine?: boolean
  /** Drops an item that is still empty once focus leaves it */
  removeEmptyOnBlur?: boolean
  showCheckboxes?: boolean
  onItemChecked?: (index: number) => void
  maxLength?: number
}

export function SortableList({
  label,
  indentWhenEmpty = false,
  addItemLabel,
  items,
  onItemsChange,
  onItemBlur,
  className = '',
  multiLine,
  removeEmptyOnBlur = false,
  showCheckboxes = false,
  onItemChecked,
  maxLength,
}: SortableListProps) {
  const dndId = useId()
  // Start with the given items so the first paint isn't empty
  const [internalItems, setInternalItems] = useState<ListItem[]>(() =>
    (items ?? []).map((value) => ({ id: nanoid(), value, noAnimate: true }))
  )
  const inputRefs = useRef<{
    [key: string]: HTMLInputElement | HTMLTextAreaElement | null
  }>({})
  // Item that just received the tail of a split line, so its caret can go to the start
  const splitFocusId = useRef<string | null>(null)

  useEffect(() => {
    if (!splitFocusId.current) return
    const el = inputRefs.current[splitFocusId.current]
    splitFocusId.current = null
    el?.focus()
    el?.setSelectionRange(0, 0)
  }, [internalItems])

  // Configure sensors for better drag detection
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8, // Require 8px of movement before dragging starts
      },
    }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  // sync external prop changes to our internal state without breaking animations or focus
  // only update internal state if it doesn't match with the current one
  useEffect(() => {
    if (!items) return

    setInternalItems((currentInternalItems) => {
      // Check if values match 1:1 in order to avoid unnecessary rebuilds
      const valuesMatch =
        items.length === currentInternalItems.length &&
        items.every((item, i) => item === currentInternalItems[i].value)

      if (valuesMatch) {
        return currentInternalItems // No changes needed
      }

      // Only rebuild when items array has actually changed
      // Try to preserve existing items and their IDs when possible
      const used = new Set<number>()
      const rebuilt = items.map((val) => {
        const idx = currentInternalItems.findIndex((it, i) => it.value === val && !used.has(i))
        if (idx !== -1) {
          used.add(idx)
          // Preserve the existing item
          return {
            ...currentInternalItems[idx],
            value: val, // Make sure value is current
            noAnimate: true,
          }
        }
        // New item - animate in unless this is the initial load
        const isInitialLoad = currentInternalItems.length === 0
        return { value: val, id: nanoid(), noAnimate: isInitialLoad }
      })
      return rebuilt
    })
  }, [items])

  // set internal state and notify the parent
  const updateItems = (newItems: ListItem[]) => {
    setInternalItems(newItems)
    onItemsChange(newItems.map((item) => item.value))
  }

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (over && active.id !== over.id) {
      const oldIndex = internalItems.findIndex((item) => item.id === active.id)
      const newIndex = internalItems.findIndex((item) => item.id === over.id)
      if (oldIndex !== -1 && newIndex !== -1) {
        updateItems(arrayMove(internalItems, oldIndex, newIndex))
      }
    }
  }

  const handleItemChange = (
    changeEvent: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    itemId: string
  ) => {
    const { value } = changeEvent.target
    const updatedItems = internalItems.map((item) =>
      item.id === itemId ? { ...item, value, autoFocus: false } : item
    )
    updateItems(updatedItems)
  }

  // Only the item that lost focus can be dropped. The one that just gained it may be new and empty.
  const handleItemBlur = (itemId: string) => {
    const blurred = internalItems.find((item) => item.id === itemId)
    if (removeEmptyOnBlur && blurred && blurred.value.trim() === '') {
      const remaining = internalItems.filter((item) => item.id !== itemId)
      updateItems(remaining)
      onItemBlur?.(remaining.map((item) => item.value))
      return
    }
    onItemBlur?.(internalItems.map((item) => item.value))
  }

  const handleRemoveItem = (itemId: string) => {
    updateItems(internalItems.filter((item) => item.id !== itemId))
  }

  const handleAddItem = () => {
    updateItems([...internalItems, { id: nanoid(), value: '', autoFocus: true, noAnimate: false }])
  }

  const handleKeydown = (
    e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
    itemId: string
  ) => {
    const currentIndex = internalItems.findIndex((item) => item.id === itemId)

    if (e.key === 'Escape' && !e.nativeEvent.isComposing) {
      e.currentTarget.blur()
      return
    }

    // In multi-line lists Shift+Enter keeps the default line break
    if (e.key === 'Enter' && !(multiLine && e.shiftKey) && !e.nativeEvent.isComposing) {
      e.preventDefault()
      // Split at the caret, dropping any selected text
      const { value: current, selectionStart: start, selectionEnd: end } = e.currentTarget
      const head = current.slice(0, start ?? current.length)
      const tail = current.slice(end ?? current.length)
      const newItem = { id: nanoid(), value: tail, autoFocus: true }
      splitFocusId.current = newItem.id
      updateItems([
        ...internalItems.slice(0, currentIndex),
        { ...internalItems[currentIndex], value: head },
        newItem,
        ...internalItems.slice(currentIndex + 1),
      ])
    }

    if (e.key === 'Backspace' && e.currentTarget.value === '' && currentIndex > 0) {
      e.preventDefault()
      const prev = inputRefs.current[internalItems[currentIndex - 1].id]
      if (prev) {
        prev.focus()
        prev.setSelectionRange(prev.value.length, prev.value.length)
      }
      updateItems(internalItems.filter((item) => item.id !== itemId))
    }

    // In multi-line lists the arrows move the caret between lines first and only
    // jump to the neighbouring item from the first or last line
    const { value, selectionStart, selectionEnd } = e.currentTarget
    const plainArrow = !e.shiftKey && !e.altKey && !e.metaKey && !e.ctrlKey

    if (e.key === 'ArrowDown' && plainArrow) {
      const onLastLine = !multiLine || !value.slice(selectionEnd ?? 0).includes('\n')
      if (onLastLine && currentIndex < internalItems.length - 1) {
        e.preventDefault()
        inputRefs.current[internalItems[currentIndex + 1].id]?.focus()
      }
    }

    if (e.key === 'ArrowUp' && plainArrow) {
      const onFirstLine = !multiLine || !value.slice(0, selectionStart ?? 0).includes('\n')
      if (onFirstLine && currentIndex > 0) {
        e.preventDefault()
        inputRefs.current[internalItems[currentIndex - 1].id]?.focus()
      }
    }
  }

  return (
    <div className={`grid w-full grid-cols-1 items-center ${className}`}>
      {label && <Label className="mb-2">{label}</Label>}
      <DndContext
        sensors={sensors}
        onDragEnd={handleDragEnd}
        modifiers={[restrictToParentElement]}
        id={dndId}
      >
        <ul className="grid grid-cols-1">
          <SortableContext
            items={internalItems.map((i) => i.id)}
            strategy={verticalListSortingStrategy}
          >
            <AnimatePresence>
              {internalItems.map(({ id, value, autoFocus, noAnimate }, index) => (
                <SortableInput
                  key={id}
                  id={id}
                  value={value}
                  inputRef={(el) => (inputRefs.current[id] = el)}
                  onChange={(e) => handleItemChange(e, id)}
                  onRemoveSelf={() => handleRemoveItem(id)}
                  onKeyDown={(e) => handleKeydown(e, id)}
                  onInputBlur={() => handleItemBlur(id)}
                  autoFocus={autoFocus}
                  multiLine={multiLine}
                  noAnimate={noAnimate}
                  showCheckbox={showCheckboxes}
                  onItemChecked={() => onItemChecked?.(index)}
                  maxLength={maxLength}
                />
              ))}
            </AnimatePresence>
          </SortableContext>
        </ul>
      </DndContext>
      {/* The button lines up with the grips above it, so with no rows it sits flush left */}
      <QuietButton
        className={cn(
          'justify-start',
          internalItems.length === 0 && !indentWhenEmpty ? 'px-0' : 'px-3'
        )}
        onClick={handleAddItem}
      >
        <Plus size={16} style={{ marginRight: '1px' }} />
        {addItemLabel}
      </QuietButton>
    </div>
  )
}
