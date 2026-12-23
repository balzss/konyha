/**
 * The slice of a SQLite database the queries use. D1 satisfies it as is.
 * `batch` must run its statements in one transaction: `developIdea` and
 * `importAll` rely on a failure leaving nothing half-written.
 */
export interface Db {
  prepare(sql: string): DbStatement
  batch(statements: DbStatement[]): Promise<unknown[]>
}

export interface DbStatement {
  bind(...values: unknown[]): DbStatement
  all<T>(): Promise<{ results: T[] }>
  first<T>(): Promise<T | null>
  run(): Promise<{ meta: { changes: number } }>
}
