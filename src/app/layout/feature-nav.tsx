import type { ComponentType, ReactNode } from 'react'
import { BookOpen, Inbox, Lightbulb, ShoppingCart } from 'lucide-react'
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
  /** What the mobile bottom bar shows when the user picks the feature */
  bottomNav?: {
    label: 'shopping-list' | 'ideas' | 'knowledge' | 'contributions'
    icon: ReactNode
  }
}

/**
 * How each optional feature appears in the sidebar and the bottom nav. Typed by feature key, so a
 * new key fails to compile until it has an entry. The sidebar lists them in this order: the pages
 * used while shopping or cooking first, then the reference pages, then the contributions inbox,
 * then the archive. The bottom bar's order is the user's own. The pages are in router.tsx; they
 * can't be listed here, because pages import the sidebar.
 */
export const featureNav: Record<FeatureKey, FeatureNav> = {
  shoppingList: {
    path: '/shopping-list',
    SidebarEntry: ShoppingListNavLink,
    bottomNav: { label: 'shopping-list', icon: <ShoppingCart /> },
  },
  ideas: {
    path: '/ideas',
    SidebarEntry: IdeasNavLink,
    bottomNav: { label: 'ideas', icon: <Lightbulb /> },
  },
  knowledge: {
    path: '/knowledge',
    SidebarEntry: KnowledgeNavLink,
    bottomNav: { label: 'knowledge', icon: <BookOpen /> },
  },
  contributions: {
    path: '/contributions',
    SidebarEntry: ContributionsNavLink,
    bottomNav: { label: 'contributions', icon: <Inbox /> },
  },
  archive: { path: '/archive', SidebarEntry: ArchiveNavLink },
}
