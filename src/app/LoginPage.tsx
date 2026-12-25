import { Navigate } from 'react-router-dom'
import { useTranslations } from 'use-intl'
import { Lock } from 'lucide-react'
import { PageShell } from '@/app/layout/PageShell'
import { useSession } from '@/app/providers/SessionProvider'
import { EmptyState } from '@/components/layout/EmptyState'
import { Loader } from '@/components/layout/Loader'
import { PageLayout } from '@/components/layout/PageLayout'
import { Button } from '@/components/ui/button'
import { LoginForm } from '@/features/auth/LoginForm'
import { usePageTitle } from '@/hooks/use-page-title'

/** Where a visitor with no page to open lands. Local accounts sign in here, the other modes go to the proxy. */
export default function LoginPage() {
  const t = useTranslations('LoginPage')
  const { signedIn, loading, authMode } = useSession()
  usePageTitle(t('title'))

  if (signedIn) return <Navigate to="/" replace />

  return (
    <PageShell>
      <PageLayout>
        {loading ? (
          <Loader />
        ) : (
          <EmptyState
            icon={Lock}
            title={t('title')}
            description={t('description')}
            action={
              authMode === 'local' ? (
                <LoginForm />
              ) : (
                <Button asChild>
                  <a href="/auth/login?next=/">{t('signIn')}</a>
                </Button>
              )
            }
          />
        )}
      </PageLayout>
    </PageShell>
  )
}
