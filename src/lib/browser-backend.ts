import initSqlJs from 'sql.js/dist/sql-wasm-browser.js'
import wasmUrl from 'sql.js/dist/sql-wasm-browser.wasm?url'
import { createStore, get, set } from 'idb-keyval'
import { acquireBackendLock, backendName, BackendLockedError } from './backend-lock'
import { createLocalBackend, type BackendStorage } from './local-backend'

const FILE_KEY = 'database'

const name = backendName()
const store = createStore(name, 'files')

const storage: BackendStorage = {
  load: () => get<Uint8Array>(FILE_KEY, store),
  save: (bytes) => set(FILE_KEY, bytes, store),
}

async function start() {
  if (!(await acquireBackendLock(name))) throw new BackendLockedError()
  // Asks the browser not to clear the data when space runs low. It may decline, and Settings says so.
  void navigator.storage?.persist?.()
  const sql = await initSqlJs({ locateFile: () => wasmUrl })
  // The flag is checked inline, so the other builds leave the sample recipe out
  const seed =
    import.meta.env.VITE_SAMPLE_RECIPE === 'true'
      ? (await import('./sample-recipe')).seedSampleRecipe
      : undefined
  return createLocalBackend(sql, storage, { seed })
}

/** The in-browser backend, started on first use. Rejects with BackendLockedError when another tab has it. */
export const backend = start()
