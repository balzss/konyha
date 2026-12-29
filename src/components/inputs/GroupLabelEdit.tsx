import { useRef, useState } from 'react'
import { useTranslations } from 'use-intl'
import { PencilLine, Check } from 'lucide-react'
import { IconButton } from '@/components/inputs/IconButton'
import { myToast } from '@/components/feedback/toast'

type Action = {
  icon: React.ReactNode
  tooltip: string
  onClick?: (e: React.SyntheticEvent) => void
  disabled?: boolean
}

type GroupLabelEditProps = {
  label: string
  onLabelChange: (newLabel: string) => void
  isInEditMode: boolean
  /** An empty label is valid when the group is the only one, it just means "unnamed". */
  allowEmpty?: boolean
  actions?: Action[]
  /** Always-visible control pinned to the end of the row. */
  trailing?: React.ReactNode
}

export function GroupLabelEdit({
  label,
  onLabelChange,
  isInEditMode,
  allowEmpty = false,
  actions = [],
  trailing,
}: GroupLabelEditProps) {
  const t = useTranslations('FormView')
  const [isInErrorState, setIsInErrorState] = useState<boolean>(false)
  const [focused, setFocused] = useState<boolean>(false)
  const [hovered, setHovered] = useState<boolean>(false)
  const labelRef = useRef<HTMLSpanElement>(null)

  const handleFocus = () => {
    setFocused(true)

    if (!labelRef.current) return

    const range = document.createRange()
    const selection = window.getSelection()
    range.selectNodeContents(labelRef.current)
    selection?.removeAllRanges()
    selection?.addRange(range)
  }

  // Saves the label, or flags the error and keeps focus when an empty label isn't allowed
  const commitLabel = () => {
    const text = labelRef.current?.textContent ?? ''
    if (text === '' && !allowEmpty) {
      setIsInErrorState(true)
      labelRef.current?.focus()
      myToast({ message: t('groupNameRequired') })
      return false
    }
    setFocused(false)
    onLabelChange(text)
    return true
  }

  const handleBlur = (e: React.FocusEvent<HTMLSpanElement>) => {
    if (e.currentTarget.parentNode?.contains(e.relatedTarget)) {
      labelRef.current?.focus()
      return
    }
    if (!commitLabel()) {
      e.preventDefault()
      return
    }
    const selection = window.getSelection()
    selection?.removeAllRanges()
  }

  const handleInput = () => {
    if (labelRef.current?.textContent !== '' && isInErrorState) setIsInErrorState(false)
  }

  const handleEditClick = (e: React.MouseEvent) => {
    e.preventDefault() // Prevent form submission
    e.stopPropagation() // Prevent event bubbling
    if (focused) {
      if (commitLabel()) labelRef.current?.blur()
    } else {
      labelRef.current?.focus()
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLSpanElement>) => {
    if (e.key === 'Enter' || e.key === 'Escape') {
      e.preventDefault() // Prevent form submission
      labelRef.current?.blur()
    }
  }

  return (
    <div
      className="flex items-center min-h-10 gap-2 text-muted-foreground relative"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={(e) => e.stopPropagation()} // Prevent event bubbling
    >
      <span
        className={`transition-[padding] transition-100 min-w-[1rem] text-xl sm:mr-0 mr-auto focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-background focus:rounded-md py-1 ${focused ? 'p-1' : ''} ${isInErrorState ? 'focus:ring-destructive' : 'focus:ring-primary'}`}
        contentEditable={isInEditMode}
        onInput={handleInput}
        onKeyDown={handleKeyDown}
        onFocus={handleFocus}
        onBlur={handleBlur}
        ref={labelRef}
        suppressContentEditableWarning
      >
        {label}
      </span>
      <IconButton
        icon={focused ? <Check /> : <PencilLine />}
        onClick={handleEditClick}
        tooltip={focused ? 'Set label' : 'Edit label'}
        variant="ghost"
        iconSize="small"
        className={focused || hovered ? '' : 'sm:hidden'}
      />
      {actions.map(({ icon, onClick, tooltip, disabled }) => (
        <IconButton
          key={tooltip}
          icon={icon}
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            onClick?.(e)
          }}
          tooltip={tooltip}
          variant="ghost"
          iconSize="small"
          className={`${hovered ? '' : 'sm:hidden'} ${focused ? 'hidden' : ''}`}
          disabled={!!disabled}
        />
      ))}
      {trailing && <div className={`ml-auto ${focused ? 'hidden' : ''}`}>{trailing}</div>}
    </div>
  )
}
