import { Navigate, useLocation } from 'react-router-dom'
import { PageShell } from '@/app/layout/PageShell'
import { useSession } from '@/app/providers/SessionProvider'
import { Loader } from '@/components/layout/Loader'
import { PageLayout } from '@/components/layout/PageLayout'
import { getUserUrl } from '@/lib/urls'
import LoginPage from './LoginPage'

/**
 * The site's front door. A signed-in user goes to their own page, a visitor of a one-user site to
 * that user's page, and any other visitor to the sign-in page. The query string comes along, so a
 * link like /?tag=abc from before user pages existed still filters.
 */
export default function HomeRedirect() {
  const { user, soleUser, loading } = useSession()
  const { search } = useLocation()

  if (loading) {
    return (
      <PageShell>
        <PageLayout>
          <Loader />
        </PageLayout>
      </PageShell>
    )
  }
  const target = user ?? soleUser
  if (target) return <Navigate to={`${getUserUrl(target.handle)}${search}`} replace />
  return <LoginPage />
}
