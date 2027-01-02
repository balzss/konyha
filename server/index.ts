import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { serve } from '@hono/node-server'
import app from '../worker/index'
import type { Env } from '../worker/env'
import { fileAssets } from './assets'
import { loadConfig } from './config'
import { createHandler } from './handler'
import { bootstrapAdminLink } from './bootstrap'
import { applyMigrations } from './migrate'
import { findOrCreateUser } from '../worker/db/users'
import { openSqlite, sqliteDb } from './sqlite'

const config = loadConfig(process.env)

mkdirSync(dirname(config.dbPath), { recursive: true })
const database = openSqlite(config.dbPath)
const applied = applyMigrations(database, 'migrations')
if (applied.length) console.log(`Applied migrations: ${applied.join(', ')}`)

const env: Env = {
  DB: sqliteDb(database),
  ASSETS: fileAssets(config.assetsDir),
  AUTH_MODE: config.authMode,
  TRUSTED_HEADER: config.trustedHeader,
  TRUSTED_PROXY_HEADER: config.trustedProxyHeader,
  TEAM_DOMAIN: config.teamDomain,
  POLICY_AUD: config.policyAud,
  TURNSTILE_SECRET: config.turnstileSecret,
  TURNSTILE_SITE_KEY: config.turnstileSiteKey,
  ADMIN_IDENTITY: config.adminIdentity,
}

// Nobody signs in with AUTH_MODE=none, so the site's one user is created here. They own the
// recipes that existed before users did, which keeps a single-user site opening on its recipes.
if (config.authMode === 'none') {
  await findOrCreateUser(env.DB, config.adminIdentity || 'owner@localhost', true)
}

// A builtin-mode server starts with no accounts, so the admin gets a one-time link to make theirs.
// There is no open page that makes the first visitor the admin.
if (config.authMode === 'builtin') {
  const path = await bootstrapAdminLink(env.DB, config.adminIdentity)
  if (path) {
    const origin = config.publicOrigin ?? `http://${config.host}:${config.port}`
    console.log(`Create the admin account for ${config.adminIdentity}: ${origin}${path}`)
  }
}

const server = serve(
  {
    fetch: createHandler({ app, env, assets: env.ASSETS, publicOrigin: config.publicOrigin }),
    port: config.port,
    hostname: config.host,
  },
  (info) => {
    console.log(`Konyha listening on http://${info.address}:${info.port}`)
    console.log(`Auth mode: ${config.authMode}. Database: ${config.dbPath}`)
    if (config.publicOrigin) console.log(`Public URL: ${config.publicOrigin}`)
  }
)

// Closing the database flushes the write-ahead log, so a stop never leaves half a write.
function shutdown() {
  server.close(() => {
    database.close()
    process.exit(0)
  })
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
