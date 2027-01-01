import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { IntlProvider } from 'use-intl'
import { useConfig } from '@/hooks/use-config'
import { useVisitorLanguage } from '@/hooks/use-visitor-language'
import { sessionQuery } from './SessionProvider'
import en from '../../../messages/en.json'
import hu from '../../../messages/hu.json'

const MESSAGES = { en, hu }
type Locale = keyof typeof MESSAGES

const STORAGE_KEY = 'konyha-language'

const isLocale = (value: unknown): value is Locale => value === 'en' || value === 'hu'

function readStoredLocale(): Locale {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (isLocale(stored)) return stored
  } catch {
    /* storage unavailable */
  }
  return 'en'
}

/**
 * The language comes with the config: the signed-in user's own, else the site's. A signed-out
 * visitor's pick, made on a sign-in page, wins over the site's. The last known language is cached
 * in localStorage so the first paint already uses it.
 */
export function I18nProvider({ children }: { children: ReactNode }) {
  const { data: config } = useConfig()
  // Only used until the config has loaded
  const [cached] = useState<Locale>(readStoredLocale)
  const [visitorLanguage] = useVisitorLanguage()
  // Observes the session the SessionProvider fetches, without fetching it here
  const { data: session } = useQuery({ ...sessionQuery, enabled: false })
  const configured = isLocale(config?.language) ? config.language : cached
  const locale = !session?.user && visitorLanguage ? visitorLanguage : configured

  useEffect(() => {
    if (!isLocale(config?.language)) return
    try {
      localStorage.setItem(STORAGE_KEY, config.language)
    } catch {
      /* storage unavailable */
    }
  }, [config?.language])

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  const timeZone = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
    } catch {
      return 'UTC'
    }
  }, [])

  return (
    <IntlProvider locale={locale} messages={MESSAGES[locale]} timeZone={timeZone}>
      {children}
    </IntlProvider>
  )
}
