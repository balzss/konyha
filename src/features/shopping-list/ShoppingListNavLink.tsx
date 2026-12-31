import { useTranslations } from 'use-intl'
import { ShoppingCart } from 'lucide-react'
import { SidebarNavLink } from '@/app/layout/SidebarNavLink'
import { useShoppingList } from './use-shopping-list'

// The badge count is a query, so the request is made only while the entry is rendered
export function ShoppingListNavLink({ isActive }: { isActive: boolean }) {
  const t = useTranslations('Navigation')
  const { shoppingList } = useShoppingList()
  const toBuyCount = shoppingList.filter((item) => !item.checked).length
  return (
    <SidebarNavLink
      href="/shopping-list"
      icon={<ShoppingCart />}
      label={t('shopping-list')}
      badge={toBuyCount > 0 ? String(toBuyCount) : undefined}
      isActive={isActive}
    />
  )
}
