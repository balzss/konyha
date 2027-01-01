import { useCallback, useSyncExternalStore } from 'react'

export type VisitorLanguage = 'en' | 'hu'

const STORAGE_KEY = 'konyha-visitor-language'
const CHANGE_EVENT = 'konyha-visitor-language-change'

export const isVisitorLanguage = (value: unknown): value is VisitorLanguage =>
  value === 'en' || value === 'hu'

// Used when the browser won't let us touch localStorage (private windows, blocked site data)
let memoryValue: VisitorLanguage | null = null

function getSnapshot(): VisitorLanguage | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (isVisitorLanguage(stored)) return stored
  } catch {
    /* storage unavailable */
  }
  return memoryValue
}

function subscribe(onChange: () => void) {
  // "storage" covers other tabs, our own event covers this one
  window.addEventListener('storage', onChange)
  window.addEventListener(CHANGE_EVENT, onChange)
  return () => {
    window.removeEventListener('storage', onChange)
    window.removeEventListener(CHANGE_EVENT, onChange)
  }
}

/**
 * The language a signed-out visitor picked on a sign-in page, saved in this browser. It is null
 * until they pick one. A signed-in user's own language takes over.
 */
export function useVisitorLanguage() {
  const language = useSyncExternalStore(subscribe, getSnapshot, () => null)

  const setLanguage = useCallback((next: VisitorLanguage) => {
    memoryValue = next
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      /* kept in memory for this tab */
    }
    window.dispatchEvent(new Event(CHANGE_EVENT))
  }, [])

  return [language, setLanguage] as const
}
