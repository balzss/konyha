import { useTranslations } from 'use-intl'
import { Lightbulb } from 'lucide-react'
import { SidebarNavLink } from '@/app/layout/SidebarNavLink'
import { useIdeas } from './use-ideas'

// The badge count is a query, so the request is made only while the entry is rendered
export function IdeasNavLink({ isActive }: { isActive: boolean }) {
  const t = useTranslations('Navigation')
  const { ideas } = useIdeas()
  return (
    <SidebarNavLink
      href="/ideas"
      icon={<Lightbulb />}
      label={t('ideas')}
      badge={ideas.length > 0 ? String(ideas.length) : undefined}
      isActive={isActive}
    />
  )
}
