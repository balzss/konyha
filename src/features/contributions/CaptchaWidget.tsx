import { useEffect, useRef } from 'react'
import { useTheme } from '@/app/providers/ThemeProvider'

type Turnstile = {
  render: (
    element: HTMLElement,
    options: {
      sitekey: string
      theme: 'light' | 'dark'
      callback: (token: string) => void
      'expired-callback': () => void
      'error-callback': () => void
    }
  ) => string
  remove: (widgetId: string) => void
}

declare global {
  interface Window {
    turnstile?: Turnstile
  }
}

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

let loading: Promise<Turnstile> | undefined

/** Loads Turnstile's script the first time a widget needs it. A failed load can be tried again. */
function loadTurnstile(): Promise<Turnstile> {
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SCRIPT_URL
    script.async = true
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error()))
    script.onerror = () => {
      script.remove()
      reject(new Error('Could not load Turnstile'))
    }
    document.head.append(script)
  }).catch((error) => {
    loading = undefined
    throw error
  })
  return loading
}

type CaptchaWidgetProps = {
  siteKey: string
  /** The token to send with the submission, or null once it expires or fails */
  onToken: (token: string | null) => void
  /** Changing it renders a fresh challenge, since a token works only once */
  resetKey: number
}

/** Cloudflare Turnstile's challenge. The page decides whether to render it, from the site key. */
export function CaptchaWidget({ siteKey, onToken, resetKey }: CaptchaWidgetProps) {
  const { resolvedTheme } = useTheme()
  const container = useRef<HTMLDivElement>(null)
  const onTokenRef = useRef(onToken)
  onTokenRef.current = onToken

  useEffect(() => {
    let widgetId: string | undefined
    let cancelled = false
    onTokenRef.current(null)
    loadTurnstile()
      .then((turnstile) => {
        if (cancelled || !container.current) return
        widgetId = turnstile.render(container.current, {
          sitekey: siteKey,
          theme: resolvedTheme,
          callback: (token) => onTokenRef.current(token),
          'expired-callback': () => onTokenRef.current(null),
          'error-callback': () => onTokenRef.current(null),
        })
      })
      .catch(() => onTokenRef.current(null))
    return () => {
      cancelled = true
      if (widgetId) window.turnstile?.remove(widgetId)
    }
  }, [siteKey, resolvedTheme, resetKey])

  return <div ref={container} />
}
