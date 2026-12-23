import { Link, useLocation } from 'react-router-dom'
import { useTranslations } from 'use-intl'
import { BookOpenText, FilePlus, Lightbulb, ShoppingCart } from 'lucide-react'
import { DotBadge } from '@/components/feedback/DotBadge'
import { useHasRecipeDraft } from '@/features/recipes/hooks/use-has-recipe-draft'
import { useIsMobile } from '@/hooks/use-mobile'
import { useEditMode } from '@/app/providers/EditModeProvider'

export function BottomNav() {
  const t = useTranslations('Navigation')
  const isMobile = useIsMobile()
  const { editor } = useEditMode()
  const hasDraft = useHasRecipeDraft()
  const { pathname } = useLocation()

  // Groceries, ideas and new recipe are private to the editor. Recipe pages are detail pages:
  // they close with the X in the top bar instead.
  if (!isMobile || !editor || pathname.startsWith('/r/')) return null

  const items = [
    { href: '/', label: t('recipes'), icon: <BookOpenText />, isActive: pathname === '/' },
    {
      href: '/shopping-list',
      label: t('groceries'),
      icon: <ShoppingCart />,
      isActive: pathname.startsWith('/shopping-list'),
    },
    {
      href: '/ideas',
      label: t('ideas'),
      icon: <Lightbulb />,
      isActive: pathname.startsWith('/ideas'),
    },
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
      <nav className="fixed bottom-0 left-0 z-50 grid h-16 w-full grid-cols-4 border-0 border-t bg-background pb-[env(safe-area-inset-bottom)] box-content">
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
