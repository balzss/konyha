/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** `client` for the build that runs without a server, the data staying in the browser. */
  readonly VITE_MODE?: 'client'
}

// The build of sql.js for browsers has the same API as the package's main file, but no types of its own
declare module 'sql.js/dist/sql-wasm-browser.js' {
  export { default } from 'sql.js'
}

declare const __BUILD_TIME__: string
declare const __BUILD_SHA__: string
