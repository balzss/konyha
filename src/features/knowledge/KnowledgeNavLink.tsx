import { useTranslations } from 'use-intl'
import { BookOpen } from 'lucide-react'
import { SidebarNavLink } from '@/app/layout/SidebarNavLink'
import { useKnowledge } from './use-knowledge'

// The badge count is a query, so the request is made only while the entry is rendered
export function KnowledgeNavLink({ isActive }: { isActive: boolean }) {
  const t = useTranslations('Navigation')
  const { entries } = useKnowledge()
  return (
    <SidebarNavLink
      href="/knowledge"
      icon={<BookOpen />}
      label={t('knowledge')}
      badge={entries.length > 0 ? String(entries.length) : undefined}
      isActive={isActive}
    />
  )
}
