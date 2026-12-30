export interface Migration {
  name: string
  sql: string
}

/** What `runMigrations` needs from a SQLite database, so Node and the browser can each supply their own. */
export interface MigrationTarget {
  exec(sql: string): void
  /** Names already recorded in `d1_migrations`. */
  applied(): string[]
  /** Runs `fn` as one transaction, rolling back if it throws. */
  transaction(fn: () => void): void
  record(name: string): void
}

/** The bookkeeping table matches the one wrangler keeps for D1, so an exported D1 database opens without re-running anything. */
export const MIGRATIONS_TABLE_SQL = `CREATE TABLE IF NOT EXISTS d1_migrations(
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT UNIQUE,
    applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
  )`

/** Applies the migrations not yet recorded, in name order, and returns the names it applied. Each file and its record commit together. */
export function runMigrations(target: MigrationTarget, migrations: Migration[]): string[] {
  target.exec(MIGRATIONS_TABLE_SQL)
  const done = new Set(target.applied())
  const applied: string[] = []
  for (const { name, sql } of [...migrations].sort((a, b) => (a.name < b.name ? -1 : 1))) {
    if (done.has(name)) continue
    target.transaction(() => {
      target.exec(sql)
      target.record(name)
    })
    applied.push(name)
  }
  return applied
}
