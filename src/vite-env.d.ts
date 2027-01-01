/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** `client` for the build that runs without a server, the data staying in the browser. */
  readonly VITE_MODE?: 'client'
  /** `true` in the build that adds a sample recipe on a first visit, like the one published for visitors. */
  readonly VITE_SAMPLE_RECIPE?: 'true'
}

// The build of sql.js for browsers has the same API as the package's main file, but no types of its own
declare module 'sql.js/dist/sql-wasm-browser.js' {
  export { default } from 'sql.js'
}

declare const __BUILD_TIME__: string
declare const __APP_VERSION__: string
declare const __BUILD_SHA__: string
