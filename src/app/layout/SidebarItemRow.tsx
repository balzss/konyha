import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { IconButton } from '@/components/inputs/IconButton'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
} from '@/components/ui/dropdown-menu'
import { SidebarMenuSubButton } from '@/components/ui/sidebar'
import { MoreVertical } from 'lucide-react'
import { useLongPress } from '@/hooks/use-long-press'
import { swallowNextClick } from '@/lib/swallow-next-click'
import { useTranslations } from 'use-intl'

interface SidebarAction {
  key: string
  label: string
  icon?: React.ReactNode
  onSelect: () => void
  /** The action opens a dialog, which takes focus. The menu must not hand it back to its trigger. */
  opensDialog?: boolean
}

interface SidebarItemRowProps {
  href: string
  displayName: string
  isMobile: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
  onNavigate: () => void
  actions: SidebarAction[]
  alwaysShowActionsOnMobile?: boolean
  isActive?: boolean
  count?: number
}

export function SidebarItemRow({
  href,
  displayName,
  isMobile,
  open,
  onOpenChange,
  onNavigate,
  actions,
  alwaysShowActionsOnMobile = true,
  isActive = false,
  count,
}: SidebarItemRowProps) {
  const tTag = useTranslations('TagActions')
  const { bind, wasLongPress } = useLongPress(() => onOpenChange(true), { enabled: true })
  const dialogOpenedRef = useRef(false)

  return (
    <div className="flex items-center gap-1 group/tagrow w-full" {...bind}>
      <SidebarMenuSubButton asChild isActive={isActive} className="flex-1">
        <Link
          to={href}
          draggable={false}
          onClick={(e) => {
            if (wasLongPress()) {
              e.preventDefault()
              e.stopPropagation()
              return
            }
            onNavigate()
          }}
          onPointerDown={(e) => {
            // Reset long press state when starting a new interaction
            if (!isMobile) {
              e.preventDefault()
            }
          }}
          onContextMenu={(e) => {
            if (isMobile) {
              e.preventDefault()
            }
          }}
        >
          <span className="truncate">{displayName}</span>
          {count !== undefined && (
            <span className="ml-1 shrink-0 text-xs tabular-nums text-muted-foreground">
              {count}
            </span>
          )}
        </Link>
      </SidebarMenuSubButton>
      {actions.length > 0 && (
        <DropdownMenu open={open} onOpenChange={(o) => onOpenChange(o)}>
          <DropdownMenuTrigger asChild>
            <IconButton
              icon={<MoreVertical className="h-4 w-4" />}
              tooltip={tTag('moreOptions')}
              iconSize="small"
              className={
                `ml-1 h-7 w-7 -translate-x-px transition-opacity ` +
                (isMobile && alwaysShowActionsOnMobile
                  ? 'opacity-100'
                  : 'opacity-0 group-hover/tagrow:opacity-100 focus:opacity-100 data-[state=open]:opacity-100')
              }
              aria-label={tTag('actionsAriaLabel', { name: displayName })}
            />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            // On touch devices the finger covers what's below the row, so prefer opening upward (Radix flips if there's no room)
            side={isMobile ? 'top' : 'bottom'}
            onPointerDownOutside={swallowNextClick}
            onCloseAutoFocus={(event) => {
              if (dialogOpenedRef.current) {
                event.preventDefault()
                dialogOpenedRef.current = false
              }
            }}
          >
            {actions.map((a) => (
              <button
                key={a.key}
                onClick={(e) => {
                  e.preventDefault()
                  dialogOpenedRef.current = !!a.opensDialog
                  a.onSelect()
                }}
                className="flex items-center gap-2 px-2 py-1.5 text-sm w-full text-left hover:bg-accent focus:bg-accent rounded-sm"
              >
                {a.icon}
                <span>{a.label}</span>
              </button>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  )
}
