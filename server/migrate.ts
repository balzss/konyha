import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type Database from 'better-sqlite3'
import { runMigrations } from '../shared/migrations'

/** Applies the `*.sql` files in `dir` in name order and returns the names it applied. */
export function applyMigrations(database: Database.Database, dir: string): string[] {
  const record = (name: string) =>
    database.prepare('INSERT INTO d1_migrations (name) VALUES (?)').run(name)
  const migrations = readdirSync(dir)
    .filter((file) => file.endsWith('.sql'))
    .map((name) => ({ name, sql: readFileSync(join(dir, name), 'utf8') }))
  return runMigrations(
    {
      exec: (sql) => void database.exec(sql),
      applied: () =>
        (database.prepare('SELECT name FROM d1_migrations').all() as { name: string }[]).map(
          (row) => row.name
        ),
      transaction: (fn) => database.transaction(fn)(),
      record,
    },
    migrations
  )
}
