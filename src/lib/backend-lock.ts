/** Raised when another tab already holds the database, so this one must not write to it. */
export class BackendLockedError extends Error {
  constructor() {
    super('The database is open in another tab')
    this.name = 'BackendLockedError'
  }
}

/**
 * The name this app's browser data goes by: its IndexedDB store, its lock and its settings keys.
 * Sites on one origin share all three, so the path the app is served from is part of the name. The
 * build's base is relative, so the path comes from the page.
 */
export function backendName(base = import.meta.env.BASE_URL, href = location.href): string {
  return `konyha-client:${new URL(base, href).pathname}`
}

/**
 * Takes the right to write the database, for as long as this tab lives. Each tab keeps its own
 * copy in memory and saves the whole file, so two writers would overwrite each other. Resolves
 * false when another tab has it. Without the Web Locks API (an old browser, or plain http away
 * from localhost) nothing can be checked, so it resolves true.
 */
export function acquireBackendLock(name: string): Promise<boolean> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks
  if (!locks) return Promise.resolve(true)
  return new Promise((resolve) => {
    void locks.request(name, { ifAvailable: true }, (lock) => {
      resolve(lock !== null)
      // A held lock is released when its callback settles, so this one never does
      return lock ? new Promise<void>(() => {}) : undefined
    })
  })
}
