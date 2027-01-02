import { Link } from 'react-router-dom'
import { useTranslations } from 'use-intl'
import { LogIn, LogOut } from 'lucide-react'
import { clearPersistedCache } from '@/app/providers/persisted-cache'
import { useSession } from '@/app/providers/SessionProvider'
import { Button } from '@/components/ui/button'
import { useSignOut } from './use-auth'

/**
 * Signing in and out belong to whatever runs the sign-in. Access has its own pages, a built-in
 * account uses the site's, and behind a trusted-header proxy there is nothing to sign out of.
 */
export function SignInOutButton() {
  const t = useTranslations('SettingsPage')
  const { signedIn, authMode } = useSession()
  const signOut = useSignOut()

  if (signedIn) {
    if (authMode === 'builtin') {
      return (
        <Button variant="outline" onClick={() => signOut.mutate()} disabled={signOut.isPending}>
          <LogOut />
          {t('signOut')}
        </Button>
      )
    }
    if (authMode === 'trusted-header') return null
    return (
      <Button asChild variant="outline">
        <a href="/cdn-cgi/access/logout" onClick={() => void clearPersistedCache()}>
          <LogOut />
          {t('signOut')}
        </a>
      </Button>
    )
  }

  return (
    <Button asChild>
      {authMode === 'builtin' ? (
        <Link to="/login">
          <LogIn />
          {t('signIn')}
        </Link>
      ) : (
        <a href="/auth/login?next=/settings">
          <LogIn />
          {t('signIn')}
        </a>
      )}
    </Button>
  )
}
