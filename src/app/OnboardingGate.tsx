import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useSession } from '@/app/providers/SessionProvider'
import { needsOnboarding } from '@/features/onboarding/needs-onboarding'
import { isClientMode } from '@/lib/client-mode'

/** Sends a user who hasn't done the first-run setup to it, from whatever page they opened. */
export function OnboardingGate({ children }: { children: ReactNode }) {
  const { user, loading } = useSession()
  const { pathname } = useLocation()

  if (!loading && needsOnboarding(user, pathname, isClientMode)) {
    return <Navigate to="/welcome" replace />
  }
  return children
}
