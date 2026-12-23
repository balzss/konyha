import { useTranslations } from 'use-intl'
import { Archive } from 'lucide-react'
import { SidebarNavLink } from '@/app/layout/SidebarNavLink'

export function ArchiveNavLink({ isActive }: { isActive: boolean }) {
  const t = useTranslations('Navigation')
  return (
    <SidebarNavLink href="/archive" icon={<Archive />} label={t('archive')} isActive={isActive} />
  )
}
