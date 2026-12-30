import { describe, expect, it } from 'vitest'
import initSqlJs from 'sql.js'
import { migrateSqlJs, openSqlJs } from '@shared/sqljs-db'
import { bundledMigrations } from '../sqljs-migrations'

describe('bundledMigrations', () => {
  it('holds numbered files with no gaps', () => {
    const names = bundledMigrations.map((migration) => migration.name).sort()
    expect(names.length).toBeGreaterThan(0)
    names.forEach((name, index) =>
      expect(name).toMatch(new RegExp(`^${String(index + 1).padStart(4, '0')}_.+\\.sql$`))
    )
  })

  it('build the full schema in sql.js', async () => {
    const database = openSqlJs(await initSqlJs())
    const applied = migrateSqlJs(database, bundledMigrations)
    expect(applied).toHaveLength(bundledMigrations.length)
    const tables = database
      .exec("SELECT name FROM sqlite_master WHERE type = 'table'")[0]
      .values.flat()
    expect(tables).toEqual(expect.arrayContaining(['recipes', 'tags', 'users', 'ideas']))
  })
})
