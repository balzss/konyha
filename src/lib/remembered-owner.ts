const KEY = 'konyha-viewed-owner'

// Kept in memory too, for browsers that block storage
let memory: string | null = null

/** The handle of the last user whose page this browser session viewed, or null. */
export function getRememberedOwner(): string | null {
  try {
    return sessionStorage.getItem(KEY) ?? memory
  } catch {
    return memory
  }
}

export function rememberOwner(handle: string) {
  memory = handle
  try {
    sessionStorage.setItem(KEY, handle)
  } catch {
    // Storage is blocked, so the in-memory copy has to do
  }
}

/** Drops the remembered owner when it is `handle`, such as after that user turns out not to exist. */
export function forgetOwner(handle: string) {
  if (getRememberedOwner() !== handle) return
  memory = null
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // Nothing stored to remove
  }
}
