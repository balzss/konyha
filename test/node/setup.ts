import Database from 'better-sqlite3'
import { afterEach, beforeEach } from 'vitest'
import { env } from './cloudflare-workers'
import { applyMigrations } from '../../server/migrate'
import { sqliteDb } from '../../server/sqlite'

// Migrate once and clone the result for each test, so every test starts from an empty database,
// the way workerd isolates storage per test.
const template = new Database(':memory:')
applyMigrations(template, 'migrations')
const schema = template.serialize()
template.close()

let current: Database.Database | undefined

beforeEach(() => {
  current = new Database(schema)
  current.pragma('foreign_keys = ON')
  env.DB = sqliteDb(current)
})

afterEach(() => current?.close())
