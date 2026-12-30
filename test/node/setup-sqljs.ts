import initSqlJs, { type Database } from 'sql.js'
import { afterEach, beforeEach } from 'vitest'
import { env } from './cloudflare-workers'
import { readdirSync, readFileSync } from 'node:fs'
import { migrateSqlJs, openSqlJs, sqlJsDb } from '../../shared/sqljs-db'

const SQL = await initSqlJs()

// Migrate once and clone the result for each test, the same way setup.ts does for better-sqlite3.
const template = openSqlJs(SQL)
migrateSqlJs(
  template,
  readdirSync('migrations')
    .filter((file) => file.endsWith('.sql'))
    .map((name) => ({ name, sql: readFileSync(`migrations/${name}`, 'utf8') }))
)
const schema = template.export()
template.close()

let current: Database | undefined

beforeEach(() => {
  current = openSqlJs(SQL, schema)
  env.DB = sqlJsDb(current)
})

afterEach(() => current?.close())
