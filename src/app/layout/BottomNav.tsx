import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTranslations } from 'use-intl'
import { BookOpenText, FilePlus, Inbox } from 'lucide-react'
import { DotBadge } from '@/components/feedback/DotBadge'
import { useHasRecipeDraft } from '@/features/recipes/hooks/use-has-recipe-draft'
import { useContributionsCount } from '@/features/contributions/use-contributions'
import { useFeatures } from '@/hooks/use-features'
import { useIsMobile } from '@/hooks/use-mobile'
import { getUserUrl } from '@/lib/urls'
import { useSession } from '@/app/providers/SessionProvider'
import type { FeatureKey } from '@shared/types'
import { featureNav } from './feature-nav'
import { isDetailPage } from './detail-page'

type NavItem = {
  href: string
  label: string
  icon: ReactNode
  isActive: boolean
  viewTransition?: boolean
  badge?: string
}

export function BottomNav() {
  const t = useTranslations('Navigation')
  const isMobile = useIsMobile()
  const { user, signedIn, authMode } = useSession()
  const pending = useContributionsCount()
  const hasDraft = useHasRecipeDraft()
  const features = useFeatures()
  const { pathname } = useLocation()

  // Groceries, ideas and new recipe are private to the signed-in user. Recipe and knowledge entry pages
  // are detail pages: they close with the arrow or X in the top bar instead.
  if (!isMobile || !signedIn || isDetailPage(pathname)) return null

  const featureItems = Object.entries(featureNav)
    .flatMap(([key, { path, bottomNav }]) =>
      bottomNav && features[key as FeatureKey] ? [{ path, ...bottomNav }] : []
    )
    .sort((a, b) => a.order - b.order)
    .map(({ path, label, icon }) => ({
      href: path,
      label: t(label),
      icon,
      isActive: pathname.startsWith(path),
    }))

  // Only for someone who takes contributions, or still has some waiting
  const showContributions =
    authMode !== 'none' && (user?.acceptsContributions === true || pending > 0)

  const items: NavItem[] = [
    {
      href: getUserUrl(user?.handle ?? null),
      label: t('recipes'),
      icon: <BookOpenText />,
      isActive: pathname === getUserUrl(user?.handle ?? null),
    },
    ...featureItems,
    ...(showContributions
      ? [
          {
            href: '/contributions',
            label: t('contributions'),
            icon: <Inbox />,
            isActive: pathname.startsWith('/contributions'),
            badge: pending > 0 ? t('contributionsPending', { count: pending }) : undefined,
          },
        ]
      : []),
    {
      href: '/r/new',
      label: t('new-recipe-button'),
      icon: <FilePlus />,
      isActive: false,
      viewTransition: true,
      badge: hasDraft ? t('unsaved-draft') : undefined,
    },
  ]

  return (
    <>
      {/* Same height as the nav below: 4rem, its 1px top border and the bottom safe area. */}
      <div aria-hidden className="h-[calc(4rem+1px+env(safe-area-inset-bottom))]" />
      <nav
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
        className="fixed bottom-0 left-0 z-50 grid h-16 w-full border-0 border-t bg-background pb-[env(safe-area-inset-bottom)] box-content"
      >
        {items.map(({ href, label, icon, isActive, viewTransition, badge }) => (
          <Link
            key={href}
            to={href}
            viewTransition={viewTransition}
            aria-current={isActive ? 'page' : undefined}
            className={`flex flex-col items-center justify-center gap-1 text-xs active:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary [&_svg]:h-5 [&_svg]:w-5 ${
              isActive ? 'font-bold text-primary' : 'text-muted-foreground'
            }`}
          >
            <span className="relative">
              {icon}
              {badge && (
                <>
                  <DotBadge className="-right-0.5 -top-0.5" />
                  <span className="sr-only">{badge}</span>
                </>
              )}
            </span>
            <span>{label}</span>
          </Link>
        ))}
      </nav>
    </>
  )
}
