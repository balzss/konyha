import { useRef } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { nanoid } from 'nanoid'
import { useTranslations } from 'use-intl'
import { ArrowUp, ArrowDown, Trash2, ListPlus, Ellipsis } from 'lucide-react'
import { Label } from '@/components/ui/label'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { IconButton } from '@/components/inputs/IconButton'
import { SortableList } from '@/components/inputs/SortableList'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { GroupLabelEdit } from './GroupLabelEdit'
import type { GroupData } from '@shared/types'

type SortableGroupsProps = {
  data: GroupData[]
  onDataChange: (newData: GroupData[]) => void
  defaultLabel: string
}

// Shown while the form has no groups yet. Never mutated, the handlers below always copy.
const emptyGroups: GroupData[] = [{ label: '', items: [] }]

export function SortableGroups({ data, onDataChange, defaultLabel }: SortableGroupsProps) {
  const t = useTranslations('FormView')
  const { confirmDelete } = useConfirmDialog()

  // Always ensure at least one group is present
  const groupData = data.length === 0 ? emptyGroups : data

  // Stable ids so motion can animate groups to their new position when reordered.
  const idsRef = useRef<string[]>([])
  while (idsRef.current.length < groupData.length) idsRef.current.push(nanoid())
  idsRef.current.length = groupData.length

  // Handlers build the next array from `data` and hand it to the parent, which owns the state.

  const handleGroupLabelChange = (index: number, newLabel: string) => {
    const newData = groupData.map((group, i) =>
      i === index ? { ...group, label: newLabel } : group
    )
    onDataChange(newData)
  }

  const handleItemsChange = (index: number, newItems: string[]) => {
    const newData = groupData.map((group, i) =>
      i === index ? { ...group, items: newItems } : group
    )
    onDataChange(newData)
  }

  const handleMoveGroup = (currentIndex: number, newIndex: number) => {
    const reorderedData = [...groupData]
    const [itemToMove] = reorderedData.splice(currentIndex, 1)
    reorderedData.splice(newIndex, 0, itemToMove)
    idsRef.current.splice(newIndex, 0, idsRef.current.splice(currentIndex, 1)[0])
    onDataChange(reorderedData)
  }

  const handleAddGroup = () => {
    const updatedData = [...groupData]
    if (updatedData.length === 1 && updatedData[0].label === '') {
      // When adding the second group, give the first one a default label
      updatedData[0] = { ...updatedData[0], label: defaultLabel }
    }
    const newData = [...updatedData, { label: t('newIngredientGroup'), items: [] }]
    onDataChange(newData)
  }

  const handleRemoveGroup = async (index: number) => {
    // Prevent removing the last group - always keep at least one
    if (groupData.length <= 1) {
      return
    }
    // Removing a group takes its ingredients with it
    const group = groupData[index]
    if (group.items.some((item) => item.trim() !== '')) {
      if (!(await confirmDelete({ name: group.label }))) return
    }
    idsRef.current.splice(index, 1)
    const remaining = groupData.filter((_, i) => i !== index)
    if (remaining.length === 1 && remaining[0].label === defaultLabel) {
      // Undo the default label that adding a second group gave the first one
      remaining[0] = { ...remaining[0], label: '' }
    }
    onDataChange(remaining)
  }

  // A lone group keeps its label editor when it has a label, so the label isn't hidden from view
  const showLabels = groupData.length > 1 || groupData[0].label !== ''

  const isAddGroupDisabled = groupData.at(-1)?.items.length === 0

  // Adding a group is rare, so it lives in a menu next to the first heading instead of a button
  const groupMenu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton
          icon={<Ellipsis />}
          tooltip={t('moreOptions')}
          variant="ghost"
          iconSize="small"
          className="-my-1"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem className="gap-2" disabled={isAddGroupDisabled} onSelect={handleAddGroup}>
          <ListPlus className="h-4 w-4" />
          {t('addIngredientGroup')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )

  return (
    // One element, so the form's gap doesn't open up between the heading and the groups
    <div>
      {!showLabels && (
        <div className="flex items-center justify-between mb-2">
          <Label>{t('ingredients')}</Label>
          {groupMenu}
        </div>
      )}
      <MotionConfig reducedMotion="user">
        <div className="flex gap-3 flex-col">
          <AnimatePresence initial={false}>
            {groupData.map((group, index) => (
              // layout="position" slides groups to their new place without stretching them
              <motion.div
                key={idsRef.current[index]}
                layout="position"
                className="flex gap-3 flex-col"
                initial={{ opacity: 0, y: 12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
              >
                {showLabels && (
                  <GroupLabelEdit
                    isInEditMode={true}
                    allowEmpty={groupData.length === 1}
                    trailing={index === 0 ? groupMenu : undefined}
                    label={group.label}
                    onLabelChange={(newValue) => handleGroupLabelChange(index, newValue)}
                    actions={[
                      {
                        tooltip: t('moveGroupUp'),
                        icon: <ArrowUp />,
                        disabled: index === 0,
                        onClick: () => handleMoveGroup(index, index - 1),
                      },
                      {
                        tooltip: t('moveGroupDown'),
                        icon: <ArrowDown />,
                        disabled: index === groupData.length - 1,
                        onClick: () => handleMoveGroup(index, index + 1),
                      },
                      {
                        tooltip: t('removeGroup'),
                        icon: <Trash2 />,
                        disabled: groupData.length <= 1,
                        onClick: () => handleRemoveGroup(index),
                      },
                    ]}
                  />
                )}
                <SortableList
                  label=""
                  addItemLabel={t('addIngredient')}
                  items={group.items}
                  removeEmptyOnBlur
                  multiLine
                  onItemsChange={(newItems) => handleItemsChange(index, newItems)}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </MotionConfig>
    </div>
  )
}
