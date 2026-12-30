import { Hono } from 'hono'
import type { SqlJsStatic } from 'sql.js'
import { migrateSqlJs, openSqlJs, sqlJsDb } from '@shared/sqljs-db'
import { api } from '../../worker/api'
import type { Env } from '../../worker/env'
import { bundledMigrations } from './sqljs-migrations'

/** The one person at the keyboard. Every request acts as them, so there is nothing to sign in to. */
const OWNER_IDENTITY = 'owner@localhost'

/** Where the database file lives between visits. */
export interface BackendStorage {
  load(): Promise<Uint8Array | undefined>
  save(bytes: Uint8Array): Promise<void>
}

export interface LocalBackend {
  /** Answers a request the way the server would, from the in-browser database. */
  request(path: string, init?: RequestInit): Promise<Response>
  /** Writes any pending changes to storage now. */
  flush(): Promise<void>
}

export interface BackendOptions {
  /** Runs once, on a brand-new database, to put starting data in it through the backend's own requests. */
  seed?: (request: LocalBackend['request']) => Promise<void>
}

const SAVE_DELAY_MS = 500

/**
 * Runs the Hono app in the browser on a sql.js database, so the app uses the same routes, SQL and
 * migrations as the server. The database is written back to `storage` shortly after each change
 * and when the page is hidden.
 */
export async function createLocalBackend(
  sql: SqlJsStatic,
  storage: BackendStorage,
  { seed }: BackendOptions = {}
): Promise<LocalBackend> {
  const stored = await storage.load()
  const database = openSqlJs(sql, stored)
  // A stored database from an earlier version of the app catches up here
  const applied = migrateSqlJs(database, bundledMigrations)
  if (applied.length) await storage.save(database.export())

  let timer: ReturnType<typeof setTimeout> | undefined
  let saving = Promise.resolve()
  const flush = () => {
    clearTimeout(timer)
    timer = undefined
    saving = saving.then(() => storage.save(database.export()))
    return saving
  }
  const scheduleSave = () => {
    if (timer === undefined) timer = setTimeout(() => void flush(), SAVE_DELAY_MS)
  }

  // A tab can close before the delay ends, and a hidden page may never come back.
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && timer !== undefined) void flush()
    })
    window.addEventListener('pagehide', () => {
      if (timer !== undefined) void flush()
    })
  }

  const env: Env = {
    DB: sqlJsDb(database, { onWrite: scheduleSave }),
    ASSETS: { fetch: async () => new Response('Not found', { status: 404 }) },
    AUTH_MODE: 'none',
    TEAM_DOMAIN: '',
    POLICY_AUD: '',
    ADMIN_IDENTITY: OWNER_IDENTITY,
    FIXED_IDENTITY: OWNER_IDENTITY,
  }
  const app = new Hono<{ Bindings: Env }>().route('/api', api)

  const backend: LocalBackend = {
    request: (path, init) => Promise.resolve(app.request(path, init, env)),
    flush,
  }

  // Only a database that was never saved gets seeded, so what a visitor deletes stays deleted
  if (!stored && seed) {
    try {
      await seed(backend.request)
      await flush()
    } catch (error) {
      // The starting data is a nicety, so a failure must not keep the app from opening
      console.error('Could not add the starting data:', error)
    }
  }
  return backend
}
