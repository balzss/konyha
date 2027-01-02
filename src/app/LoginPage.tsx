import { Navigate } from 'react-router-dom'
import { useTranslations } from 'use-intl'
import { Lock } from 'lucide-react'
import { useSession } from '@/app/providers/SessionProvider'
import { Loader } from '@/components/layout/Loader'
import { Button } from '@/components/ui/button'
import { AuthLayout } from '@/features/auth/AuthLayout'
import { LoginForm } from '@/features/auth/LoginForm'
import { usePageTitle } from '@/hooks/use-page-title'

/** Where a visitor with no page to open lands. Built-in accounts sign in here, the other modes go to the proxy. */
export default function LoginPage() {
  const t = useTranslations('LoginPage')
  const { signedIn, loading, authMode } = useSession()
  usePageTitle(t('title'))

  if (signedIn) return <Navigate to="/" replace />

  return (
    <AuthLayout icon={Lock} title={t('title')} description={t('description')}>
      {loading ? (
        <Loader />
      ) : authMode === 'builtin' ? (
        <LoginForm />
      ) : (
        <Button asChild>
          <a href="/auth/login?next=/">{t('signIn')}</a>
        </Button>
      )}
    </AuthLayout>
  )
}
