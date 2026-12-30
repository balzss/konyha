import { useTranslations } from 'use-intl'
import { ContactRound } from 'lucide-react'
import { cn } from '@/lib/utils'

type RecipeGuestBadgeProps = {
  /** Who contributed the recipe. Nothing shows without a name. */
  guestName: string | null | undefined
  className?: string
}

/** A contact icon and the contributor's name, styled like the time badge it sits next to. */
export function RecipeGuestBadge({ guestName, className }: RecipeGuestBadgeProps) {
  const t = useTranslations('RecipeView')
  if (!guestName) return null

  return (
    <div
      className={cn('flex min-w-0 items-center gap-1', className)}
      title={t('contributedBy', { name: guestName })}
    >
      <ContactRound size="1rem" className="shrink-0" aria-hidden />
      <span className="sr-only">{t('contributedBy', { name: '' })}</span>
      <span className="truncate">{guestName}</span>
    </div>
  )
}
