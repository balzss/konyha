import initSqlJs from 'sql.js/dist/sql-wasm-browser.js'
import wasmUrl from 'sql.js/dist/sql-wasm-browser.wasm?url'
import { createStore, get, set } from 'idb-keyval'
import { createLocalBackend, type BackendStorage } from './local-backend'

const FILE_KEY = 'database'

/**
 * Sites on one origin share IndexedDB, so the database name carries the path the app is served
 * from. A different project on the same host then can't read or overwrite it. The build's base is
 * relative, so the path comes from the page.
 */
const store = createStore(
  `konyha-client:${new URL(import.meta.env.BASE_URL, location.href).pathname}`,
  'files'
)

const storage: BackendStorage = {
  load: () => get<Uint8Array>(FILE_KEY, store),
  save: (bytes) => set(FILE_KEY, bytes, store),
}

/** The in-browser backend, started on first use. */
export const backend = initSqlJs({ locateFile: () => wasmUrl }).then((sql) =>
  createLocalBackend(sql, storage)
)
