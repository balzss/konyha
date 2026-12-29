import { useTranslations } from 'use-intl'
import { UserRound } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'

type RecipeGuestBadgeProps = {
  /** Who contributed the recipe. Nothing shows without a name. */
  guestName: string | null | undefined
  className?: string
}

/** A muted person icon that sits inline after a title, like the status icon. */
export function RecipeGuestBadge({ guestName, className }: RecipeGuestBadgeProps) {
  const t = useTranslations('RecipeView')
  if (!guestName) return null

  const label = t('contributedBy', { name: guestName })
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span
            className={cn(
              'inline-flex align-middle text-muted-foreground [&_svg]:-mt-0.5',
              className
            )}
          >
            <UserRound size="1rem" aria-hidden />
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
