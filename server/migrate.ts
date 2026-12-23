import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type Database from 'better-sqlite3'

/**
 * Applies the `*.sql` files in `dir` in name order and returns the names it applied.
 * The bookkeeping table matches the one wrangler keeps for D1, so a database exported
 * from D1 opens without re-running anything. Each file and its record commit together.
 */
export function applyMigrations(database: Database.Database, dir: string): string[] {
  database.exec(`CREATE TABLE IF NOT EXISTS d1_migrations(
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT UNIQUE,
    applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
  )`)
  const done = new Set(
    (database.prepare('SELECT name FROM d1_migrations').all() as { name: string }[]).map(
      (row) => row.name
    )
  )
  const record = database.prepare('INSERT INTO d1_migrations (name) VALUES (?)')
  const applied: string[] = []
  for (const name of readdirSync(dir)
    .filter((file) => file.endsWith('.sql'))
    .sort()) {
    if (done.has(name)) continue
    const sql = readFileSync(join(dir, name), 'utf8')
    database.transaction(() => {
      database.exec(sql)
      record.run(name)
    })()
    applied.push(name)
  }
  return applied
}
