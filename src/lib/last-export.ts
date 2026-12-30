import { backendName } from './backend-lock'

// localStorage is shared by every site on the origin, so the key carries the app's path
const key = () => `${backendName()}:last-export`

/** When the data was last exported from this browser, or null if it never was. */
export function getLastExport(): Date | null {
  try {
    const value = localStorage.getItem(key())
    const date = value ? new Date(value) : null
    return date && !Number.isNaN(date.getTime()) ? date : null
  } catch {
    return null
  }
}

export function markExported(now = new Date()) {
  try {
    localStorage.setItem(key(), now.toISOString())
  } catch {
    // Storage can be blocked. The export itself already went out.
  }
}
