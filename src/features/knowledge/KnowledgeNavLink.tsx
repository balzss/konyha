import { useTranslations } from 'use-intl'
import { BookOpen } from 'lucide-react'
import { SidebarNavLink } from '@/app/layout/SidebarNavLink'

export function KnowledgeNavLink({ isActive }: { isActive: boolean }) {
  const t = useTranslations('Navigation')
  return (
    <SidebarNavLink
      href="/knowledge"
      icon={<BookOpen />}
      label={t('knowledge')}
      isActive={isActive}
    />
  )
}
