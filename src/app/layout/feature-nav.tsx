import type { ComponentType, ReactNode } from 'react'
import { Lightbulb, ShoppingCart } from 'lucide-react'
import type { FeatureKey } from '@shared/types'
import { ContributionsNavLink } from '@/features/contributions/ContributionsNavLink'
import { IdeasNavLink } from '@/features/ideas/IdeasNavLink'
import { ShoppingListNavLink } from '@/features/shopping-list/ShoppingListNavLink'
import { ArchiveNavLink } from '@/features/recipes/components/ArchiveNavLink'
import { KnowledgeNavLink } from '@/features/knowledge/KnowledgeNavLink'

type FeatureNav = {
  /** The page the entry opens, which the sidebar highlights while it is shown */
  path: string
  SidebarEntry: ComponentType<{ isActive: boolean }>
  /** Features without one appear in the sidebar only */
  bottomNav?: { order: number; label: 'shopping-list' | 'ideas'; icon: ReactNode }
}

/**
 * How each optional feature appears in the sidebar and the bottom nav. Typed by feature key, so a
 * new key fails to compile until it has an entry. The sidebar lists them in this order: the pages
 * used while shopping or cooking first, in the bottom nav's order, then the reference pages, then
 * the contributions inbox, then the archive. The pages are in router.tsx; they can't be listed here, because pages import the
 * sidebar.
 */
export const featureNav: Record<FeatureKey, FeatureNav> = {
  shoppingList: {
    path: '/shopping-list',
    SidebarEntry: ShoppingListNavLink,
    bottomNav: { order: 1, label: 'shopping-list', icon: <ShoppingCart /> },
  },
  ideas: {
    path: '/ideas',
    SidebarEntry: IdeasNavLink,
    bottomNav: { order: 2, label: 'ideas', icon: <Lightbulb /> },
  },
  knowledge: { path: '/knowledge', SidebarEntry: KnowledgeNavLink },
  contributions: { path: '/contributions', SidebarEntry: ContributionsNavLink },
  archive: { path: '/archive', SidebarEntry: ArchiveNavLink },
}
