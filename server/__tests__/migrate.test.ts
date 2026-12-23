import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import Database from 'better-sqlite3'
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { applyMigrations } from '../migrate'

const migrationsDir = fileURLToPath(new URL('../../migrations', import.meta.url))

let database: Database.Database
let dir: string

beforeEach(() => {
  database = new Database(':memory:')
  dir = mkdtempSync(join(tmpdir(), 'konyha-migrations-'))
})

afterEach(() => rmSync(dir, { recursive: true, force: true }))

const tables = () =>
  (
    database.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as {
      name: string
    }[]
  ).map((row) => row.name)

describe('applyMigrations', () => {
  it('applies every migration in name order, then nothing on a second run', () => {
    const expected = readdirSync(migrationsDir)
      .filter((file) => file.endsWith('.sql'))
      .sort()
    expect(applyMigrations(database, migrationsDir)).toEqual(expected)
    expect(applyMigrations(database, migrationsDir)).toEqual([])
    const recorded = database.prepare('SELECT name FROM d1_migrations ORDER BY id').all() as {
      name: string
    }[]
    expect(recorded.map((row) => row.name)).toEqual(expected)
    expect(tables()).toEqual(
      expect.arrayContaining(['recipes', 'tags', 'recipe_tags', 'ideas', 'knowledge_entries'])
    )
  })

  it('applies only the files added since the last run', () => {
    writeFileSync(join(dir, '0001_a.sql'), 'CREATE TABLE a (id TEXT);')
    expect(applyMigrations(database, dir)).toEqual(['0001_a.sql'])
    writeFileSync(join(dir, '0002_b.sql'), 'CREATE TABLE b (id TEXT);')
    expect(applyMigrations(database, dir)).toEqual(['0002_b.sql'])
  })

  it('leaves no record and no partial schema when a migration fails', () => {
    writeFileSync(join(dir, '0001_a.sql'), 'CREATE TABLE a (id TEXT);')
    writeFileSync(
      join(dir, '0002_broken.sql'),
      'CREATE TABLE b (id TEXT); INSERT INTO missing VALUES (1);'
    )
    expect(() => applyMigrations(database, dir)).toThrow(/no such table/)
    expect(tables()).toContain('a')
    expect(tables()).not.toContain('b')
    const recorded = database.prepare('SELECT name FROM d1_migrations').all() as { name: string }[]
    expect(recorded.map((row) => row.name)).toEqual(['0001_a.sql'])
  })
})
