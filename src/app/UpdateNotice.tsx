import { useEffect, useRef } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { useTranslations } from 'use-intl'
import { myToast } from '@/components/feedback/toast'

const CHECK_INTERVAL = 1000 * 60 * 60

// Offers a new frontend version once the service worker has it. The page only reloads when the
// user presses the action, so an open edit form is never replaced unasked.
export function UpdateNotice() {
  const t = useTranslations('UpdateNotice')
  const registration = useRef<ServiceWorkerRegistration>(undefined)
  const lastCheck = useRef(Date.now())

  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registered) {
      registration.current = registered
    },
  })

  // Browsers check for a new service worker on navigation. An installed app can stay open for
  // days, so check again when it comes back into view.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible' || !navigator.onLine) return
      if (Date.now() - lastCheck.current < CHECK_INTERVAL) return
      lastCheck.current = Date.now()
      registration.current?.update().catch(() => {})
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])

  useEffect(() => {
    if (!needRefresh) return
    myToast({
      id: 'update-notice',
      message: t('message'),
      duration: Infinity,
      action: { label: t('action'), onClick: () => void updateServiceWorker(true) },
    })
  }, [needRefresh, t, updateServiceWorker])

  return null
}
