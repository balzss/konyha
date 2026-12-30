import { beforeAll, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js'
import { migrateSqlJs, openSqlJs, sqlJsDb } from '../sqljs-db'
import type { Db } from '../../worker/db/types'

let SQL: SqlJsStatic
let raw: Database
let db: Db
let onWrite: Mock<() => void>

beforeAll(async () => {
  SQL = await initSqlJs()
})

beforeEach(() => {
  raw = openSqlJs(SQL)
  migrateSqlJs(raw, schema)
  onWrite = vi.fn<() => void>()
  db = sqlJsDb(raw, { onWrite })
})

const insertTag = (id: string, name: string) =>
  db.prepare('INSERT INTO tags (id, display_name) VALUES (?, ?)').bind(id, name)

const schema = [
  { name: '0002_items.sql', sql: 'CREATE TABLE items (id TEXT PRIMARY KEY);' },
  {
    name: '0001_base.sql',
    sql: `CREATE TABLE tags (id TEXT PRIMARY KEY, display_name TEXT NOT NULL);
      CREATE TABLE shopping_list (position INTEGER, text TEXT, checked INTEGER DEFAULT 0);
      CREATE TABLE recipe_tags (
        recipe_id TEXT NOT NULL,
        tag_id TEXT NOT NULL REFERENCES tags(id)
      );`,
  },
]

describe('migrations', () => {
  it('applies them in name order, then nothing on a second run', () => {
    const fresh = openSqlJs(SQL)
    expect(migrateSqlJs(fresh, schema)).toEqual(['0001_base.sql', '0002_items.sql'])
    expect(migrateSqlJs(fresh, schema)).toEqual([])
    expect(fresh.exec('SELECT name FROM d1_migrations ORDER BY id')[0].values).toEqual([
      ['0001_base.sql'],
      ['0002_items.sql'],
    ])
  })

  it('leaves no record and no partial schema when a migration fails', () => {
    const fresh = openSqlJs(SQL)
    expect(() =>
      migrateSqlJs(fresh, [
        { name: '0001_a.sql', sql: 'CREATE TABLE a (id TEXT);' },
        {
          name: '0002_broken.sql',
          sql: 'CREATE TABLE b (id TEXT); INSERT INTO missing VALUES (1);',
        },
      ])
    ).toThrow(/no such table/)
    const tables = fresh
      .exec("SELECT name FROM sqlite_master WHERE type = 'table'")[0]
      .values.flat()
    expect(tables).toContain('a')
    expect(tables).not.toContain('b')
    expect(fresh.exec('SELECT name FROM d1_migrations')[0].values).toEqual([['0001_a.sql']])
  })
})

describe('statements', () => {
  it('returns null when no row matches', async () => {
    expect(await db.prepare('SELECT * FROM tags WHERE id = ?').bind('missing').first()).toBeNull()
  })

  it('binds booleans and undefined the way the data is stored', async () => {
    await db
      .prepare('INSERT INTO shopping_list (position, text, checked) VALUES (?, ?, ?)')
      .bind(0, 'milk', true)
      .run()
    const row = await db
      .prepare('SELECT checked FROM shopping_list WHERE text = ?')
      .bind('milk')
      .first<{ checked: number }>()
    expect(row?.checked).toBe(1)
    const empty = await db.prepare('SELECT ? AS value').bind(undefined).first<{ value: null }>()
    expect(empty?.value).toBeNull()
  })

  it('reports the number of changed rows', async () => {
    await insertTag('a', 'soup').run()
    const { meta } = await db.prepare('DELETE FROM tags').run()
    expect(meta.changes).toBe(1)
  })

  it('reads rows written by a RETURNING statement', async () => {
    const { results } = await db
      .prepare('INSERT INTO tags (id, display_name) VALUES (?, ?) RETURNING id')
      .bind('a', 'soup')
      .all<{ id: string }>()
    expect(results).toEqual([{ id: 'a' }])
  })
})

describe('batch', () => {
  it('rolls back every statement when one fails', async () => {
    await expect(db.batch([insertTag('a', 'one'), insertTag('a', 'two')])).rejects.toThrow(/UNIQUE/)
    expect((await db.prepare('SELECT COUNT(*) AS n FROM tags').first<{ n: number }>())?.n).toBe(0)
  })

  it('rejects statements from another database', async () => {
    const other = sqlJsDb(openSqlJs(SQL))
    await expect(db.batch([other.prepare('SELECT 1')])).rejects.toThrow(/only accepts/)
  })
})

describe('foreign keys', () => {
  const orphan = () =>
    db.prepare('INSERT INTO recipe_tags (recipe_id, tag_id) VALUES (?, ?)').bind('x', 'y').run()

  it('are enforced', async () => {
    await expect(orphan()).rejects.toThrow(/FOREIGN KEY/)
  })

  it('stay enforced after the database is exported and reopened from the bytes', async () => {
    const reopened = sqlJsDb(openSqlJs(SQL, raw.export()))
    await expect(
      reopened
        .prepare('INSERT INTO recipe_tags (recipe_id, tag_id) VALUES (?, ?)')
        .bind('x', 'y')
        .run()
    ).rejects.toThrow(/FOREIGN KEY/)
    // and on the exported database itself
    await expect(orphan()).rejects.toThrow(/FOREIGN KEY/)
  })
})

describe('onWrite', () => {
  it('fires for a changed row and a committed batch, not for a read or a failed batch', async () => {
    await db.prepare('SELECT 1').all()
    expect(onWrite).not.toHaveBeenCalled()
    await insertTag('a', 'soup').run()
    expect(onWrite).toHaveBeenCalledTimes(1)
    await db.batch([insertTag('b', 'two'), insertTag('c', 'three')])
    expect(onWrite).toHaveBeenCalledTimes(2)
    await expect(db.batch([insertTag('d', 'four'), insertTag('a', 'dup')])).rejects.toThrow()
    expect(onWrite).toHaveBeenCalledTimes(2)
  })
})
