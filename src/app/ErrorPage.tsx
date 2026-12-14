import { useTranslations } from 'use-intl'
import { TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { usePageTitle } from '@/hooks/use-page-title'
import { PageShell } from '@/app/layout/PageShell'
import { PageLayout } from '@/components/layout/PageLayout'
import { EmptyState } from '@/components/layout/EmptyState'

// Shown when a page throws while rendering or its code fails to load. The shell around it stays up.
export default function ErrorPage() {
  const t = useTranslations('ErrorPage')
  usePageTitle(t('title'))

  return (
    <PageShell>
      <PageLayout>
        <EmptyState
          icon={TriangleAlert}
          title={t('title')}
          action={<Button onClick={() => window.location.reload()}>{t('retry')}</Button>}
        />
      </PageLayout>
    </PageShell>
  )
}
