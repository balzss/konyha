import { useTranslations } from 'use-intl'
import { Hammer, Lock } from 'lucide-react'
import { cn } from '@/lib/utils'
import { isClientMode } from '@/lib/client-mode'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import type { RecipeStatus } from '@shared/types'

type RecipeStatusBadgeProps = {
  status: RecipeStatus
  /** `meta` matches the yield and time rows on the recipe page. `icon` is a muted icon that sits inline after a title. */
  variant?: 'meta' | 'icon'
  className?: string
}

/** Marks a recipe that is still being worked on or only its owner can see. Public recipes show nothing, and neither does any ready recipe in the client build, where everything is private. */
export function RecipeStatusBadge({ status, variant = 'meta', className }: RecipeStatusBadgeProps) {
  const t = useTranslations('RecipeStatus')
  if (status === 'ready_public' || (isClientMode && status !== 'development')) return null

  const isDevelopment = status === 'development'
  const Icon = isDevelopment ? Hammer : Lock
  const label = t(isDevelopment ? 'development' : 'ready_private')

  if (variant === 'icon') {
    return (
      <>
        {/* A word joiner stops the line from breaking before the icon, so it stays with the last word of the title */}
        {'⁠'}
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <span
                className={cn(
                  'inline-flex align-middle text-muted-foreground [&_svg]:-mt-0.5',
                  className
                )}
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
      </>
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
