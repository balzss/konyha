import { useEffect, useState, type ReactNode } from 'react'
import { useTranslations } from 'use-intl'
import { TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/layout/EmptyState'
import { BackendLockedError } from '@/lib/backend-lock'
import { getErrorMessage } from '@/lib/utils'

type Startup = { status: 'loading' | 'ready' | 'locked' } | { status: 'failed'; message: string }

function Gate({ children }: { children: ReactNode }) {
  const t = useTranslations('ClientMode')
  const [startup, setStartup] = useState<Startup>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    import('@/lib/browser-backend')
      .then((module) => module.backend)
      .then(() => !cancelled && setStartup({ status: 'ready' }))
      .catch((error) => {
        if (cancelled) return
        setStartup(
          error instanceof BackendLockedError
            ? { status: 'locked' }
            : { status: 'failed', message: getErrorMessage(error) }
        )
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (startup.status === 'loading') return null
  if (startup.status === 'ready') return children

  const locked = startup.status === 'locked'
  const message = startup.status === 'failed' ? startup.message : ''
  return (
    <div className="flex min-h-svh w-full items-center justify-center p-4">
      <EmptyState
        icon={TriangleAlert}
        title={t(locked ? 'lockedTitle' : 'failedTitle')}
        description={locked ? t('lockedBody') : t('failedBody', { message })}
        action={<Button onClick={() => window.location.reload()}>{t('tryAgain')}</Button>}
      />
    </div>
  )
}

/**
 * In the client build, waits for the in-browser database before the app runs, and says so when it
 * can't open: another tab has it, or the browser blocks its storage. Other builds pass through.
 */
export function ClientModeGate({ children }: { children: ReactNode }) {
  // Checked here, not through isClientMode, so the other builds drop the backend import with it
  return import.meta.env.VITE_MODE === 'client' ? <Gate>{children}</Gate> : children
}
