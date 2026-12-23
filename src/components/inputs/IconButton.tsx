import { forwardRef } from 'react'
import { Button, type ButtonProps } from '@/components/ui/button'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { DotBadge } from '@/components/feedback/DotBadge'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'

type IconButtonProps = ButtonProps & {
  icon: React.ReactNode
  tooltip: React.ReactNode
  variant?: 'default' | 'ghost' | 'secondary' | 'outline'
  iconSize?: 'normal' | 'small'
  isActive?: boolean
  /** Shows a small dot on the icon, e.g. to flag an active filter. */
  showDot?: boolean
} & (
    | {
        href: string
        /** Replace the current history entry instead of adding one. */ replace?: boolean
        /** Location state handed to the page the link opens. */
        state?: unknown
        /** Animates the navigation with a view transition. */
        viewTransition?: boolean
      }
    | { href?: never; replace?: never; state?: never; viewTransition?: never }
  )

// Radix triggers (`asChild`) attach a ref to this component to anchor popovers, so it must forward it.
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  {
    icon,
    tooltip,
    variant = 'ghost',
    iconSize = 'normal',
    isActive = false,
    showDot = false,
    className = '',
    href,
    replace,
    state,
    viewTransition,
    ...rest
  },
  ref
) {
  const isTouchDevice =
    typeof window !== 'undefined' && window?.matchMedia('(pointer: coarse)').matches

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger
          asChild
          // Closing a menu or popover hands focus back to its trigger by script, which would reopen the tooltip.
          // Keyboard focus still shows it.
          onFocus={(e) => {
            if (!e.currentTarget.matches(':focus-visible')) e.preventDefault()
          }}
        >
          <Button
            type={href ? undefined : 'button'}
            // The tooltip is only in the DOM while open, so it can't name the button for screen readers
            aria-label={typeof tooltip === 'string' ? tooltip : undefined}
            {...rest}
            ref={ref}
            variant={variant}
            size="icon"
            className={cn(
              'relative',
              iconSize === 'small' ? 'h-6 w-6' : 'h-9 w-9',
              isActive && 'bg-accent text-accent-foreground',
              className
            )}
            asChild={!!href}
          >
            {href ? (
              <Link to={href} replace={replace} state={state} viewTransition={viewTransition}>
                {icon}
              </Link>
            ) : (
              <>
                {icon}
                {showDot && <DotBadge className="right-1.5 top-1.5" />}
              </>
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent className={isTouchDevice ? 'hidden' : ''}>
          <p>{tooltip}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
})
