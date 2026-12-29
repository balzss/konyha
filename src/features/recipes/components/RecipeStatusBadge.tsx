import { useTranslations } from 'use-intl'
import { Hammer, Lock } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import type { RecipeStatus } from '@shared/types'

type RecipeStatusBadgeProps = {
  status: RecipeStatus
  /** `meta` matches the yield and time rows on the recipe page. `icon` is a muted icon that sits inline before a title. */
  variant?: 'meta' | 'icon'
  className?: string
}

/** Marks a recipe that is still being worked on or only its owner can see. Public recipes show nothing. */
export function RecipeStatusBadge({ status, variant = 'meta', className }: RecipeStatusBadgeProps) {
  const t = useTranslations('RecipeStatus')
  if (status === 'ready_public') return null

  const isDevelopment = status === 'development'
  const Icon = isDevelopment ? Hammer : Lock
  const label = t(isDevelopment ? 'development' : 'ready_private')

  if (variant === 'icon') {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            {/* One title line tall, so the icon centres on the first line however long the title wraps */}
            <span
              className={cn('flex h-[1lh] shrink-0 items-center text-muted-foreground', className)}
            >
              <Icon size="1rem" aria-hidden />
              <span className="sr-only">{label}</span>
            </span>
          </TooltipTrigger>
          <TooltipContent>
            <p>{label}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    )
  }

  return (
    <div
      className={cn(
        'flex gap-1 items-center',
        isDevelopment && 'text-amber-700 dark:text-amber-400',
        className
      )}
    >
      <Icon size="1rem" aria-hidden />
      <span>{label}</span>
    </div>
  )
}
