import { useTranslations } from 'use-intl'
import { Inbox } from 'lucide-react'
import { SidebarNavLink } from '@/app/layout/SidebarNavLink'
import { useContributionsCount } from './use-contributions'

// The count is a query, so the request is made only while the entry is rendered
export function ContributionsNavLink({ isActive }: { isActive: boolean }) {
  const t = useTranslations('Navigation')
  const count = useContributionsCount()
  return (
    <SidebarNavLink
      href="/contributions"
      icon={<Inbox />}
      label={t('contributions')}
      badge={count > 0 ? String(count) : undefined}
      isActive={isActive}
    />
  )
}
