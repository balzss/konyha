import Database from 'better-sqlite3'
import type { Db, DbStatement } from '../worker/db/types'

type Param = string | number | bigint | Buffer | null

/** better-sqlite3 rejects booleans and undefined, D1 accepts them, so map them the way the data is stored. */
function toParam(value: unknown): Param {
  if (value === undefined || value === null) return null
  if (typeof value === 'boolean') return value ? 1 : 0
  return value as Param
}

class Statement implements DbStatement {
  constructor(
    private readonly database: Database.Database,
    readonly sql: string,
    private readonly values: Param[] = []
  ) {}

  bind(...values: unknown[]): Statement {
    return new Statement(this.database, this.sql, values.map(toParam))
  }

  async all<T>(): Promise<{ results: T[] }> {
    return { results: this.database.prepare(this.sql).all(...this.values) as T[] }
  }

  async first<T>(): Promise<T | null> {
    return (this.database.prepare(this.sql).get(...this.values) as T | undefined) ?? null
  }

  async run(): Promise<{ meta: { changes: number } }> {
    return this.runSync()
  }

  belongsTo(database: Database.Database): boolean {
    return this.database === database
  }

  /** Synchronous so `batch` can run several statements inside one transaction. */
  runSync(): { meta: { changes: number } } {
    const { changes } = this.database.prepare(this.sql).run(...this.values)
    return { meta: { changes } }
  }
}

/** Opens the database file with the pragmas the app relies on. D1 always enforces foreign keys. */
export function openSqlite(path: string): Database.Database {
  const database = new Database(path)
  database.pragma('foreign_keys = ON')
  database.pragma('journal_mode = WAL')
  return database
}

export function sqliteDb(database: Database.Database): Db {
  return {
    prepare: (sql) => new Statement(database, sql),
    async batch(statements) {
      const own = statements.map((statement) => {
        if (!(statement instanceof Statement && statement.belongsTo(database)))
          throw new Error('batch() only accepts statements from this database')
        return statement
      })
      return database.transaction(() => own.map((statement) => statement.runSync()))()
    },
  }
}
