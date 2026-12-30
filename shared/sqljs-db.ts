import type { Database, SqlJsStatic, SqlValue } from 'sql.js'
import { runMigrations, type Migration } from './migrations'
import type { Db, DbStatement } from '../worker/db/types'

/** sql.js rejects booleans and undefined, D1 accepts them, so map them the way the data is stored. */
function toParam(value: unknown): SqlValue {
  if (value === undefined || value === null) return null
  if (typeof value === 'boolean') return value ? 1 : 0
  return value as SqlValue
}

interface Context {
  database: Database
  /** Called after a statement or batch that changed rows, so the caller can persist the database. */
  onWrite?: () => void
}

const totalChanges = (database: Database) =>
  database.exec('SELECT total_changes()')[0].values[0][0] as number

/** Runs `work`, then reports a write if it changed any rows. */
function tracked<T>({ database, onWrite }: Context, work: () => T): T {
  if (!onWrite) return work()
  const before = totalChanges(database)
  const result = work()
  if (totalChanges(database) !== before) onWrite()
  return result
}

class Statement implements DbStatement {
  constructor(
    private readonly context: Context,
    readonly sql: string,
    private readonly values: SqlValue[] = []
  ) {}

  bind(...values: unknown[]): Statement {
    return new Statement(this.context, this.sql, values.map(toParam))
  }

  async all<T>(): Promise<{ results: T[] }> {
    return { results: tracked(this.context, () => this.rows<T>()) }
  }

  async first<T>(): Promise<T | null> {
    return tracked(this.context, () => this.rows<T>(1)[0] ?? null)
  }

  async run(): Promise<{ meta: { changes: number } }> {
    return tracked(this.context, () => this.runSync())
  }

  belongsTo(database: Database): boolean {
    return this.context.database === database
  }

  /** Synchronous so `batch` can run several statements inside one transaction. */
  runSync(): { meta: { changes: number } } {
    const { database } = this.context
    database.run(this.sql, this.values)
    return { meta: { changes: database.getRowsModified() } }
  }

  private rows<T>(limit = Infinity): T[] {
    const statement = this.context.database.prepare(this.sql, this.values)
    try {
      const rows: T[] = []
      while (rows.length < limit && statement.step()) rows.push(statement.getAsObject() as T)
      return rows
    } finally {
      statement.free()
    }
  }
}

/** Opens a database, empty or from the bytes of an earlier `export()`, with the pragmas the app relies on. */
export function openSqlJs(sql: SqlJsStatic, data?: ArrayLike<number>): Database {
  const database = new sql.Database(data)
  // D1 always enforces foreign keys
  database.exec('PRAGMA foreign_keys = ON')
  return database
}

export function sqlJsDb(database: Database, options: { onWrite?: () => void } = {}): Db {
  const context: Context = { database, onWrite: options.onWrite }
  return {
    prepare: (sql) => new Statement(context, sql),
    async batch(statements) {
      const own = statements.map((statement) => {
        if (!(statement instanceof Statement && statement.belongsTo(database)))
          throw new Error('batch() only accepts statements from this database')
        return statement
      })
      return tracked(context, () => {
        database.exec('BEGIN')
        try {
          const results = own.map((statement) => statement.runSync())
          database.exec('COMMIT')
          return results
        } catch (error) {
          database.exec('ROLLBACK')
          throw error
        }
      })
    },
  }
}

/** Applies the migrations not yet recorded in the database and returns the names it applied. */
export function migrateSqlJs(database: Database, migrations: Migration[]): string[] {
  return runMigrations(
    {
      exec: (sql) => void database.exec(sql),
      applied: () =>
        (database.exec('SELECT name FROM d1_migrations')[0]?.values ?? []).map(
          ([name]) => name as string
        ),
      transaction(fn) {
        database.exec('BEGIN')
        try {
          fn()
          database.exec('COMMIT')
        } catch (error) {
          database.exec('ROLLBACK')
          throw error
        }
      },
      record: (name) => database.run('INSERT INTO d1_migrations (name) VALUES (?)', [name]),
    },
    migrations
  )
}
