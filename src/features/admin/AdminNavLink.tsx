import { useTranslations } from 'use-intl'
import { Users } from 'lucide-react'
import { SidebarNavLink } from '@/app/layout/SidebarNavLink'

export function AdminNavLink({ isActive }: { isActive: boolean }) {
  const t = useTranslations('Navigation')
  return (
    <SidebarNavLink href="/admin/users" icon={<Users />} label={t('users')} isActive={isActive} />
  )
}
