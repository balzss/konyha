import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import Database from 'better-sqlite3'
import { copyFileSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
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

  it('moves existing data through the users migration', () => {
    database.pragma('foreign_keys = ON')
    const before = readdirSync(migrationsDir).filter((file) => file < '0006')
    for (const file of before) copyFileSync(join(migrationsDir, file), join(dir, file))
    applyMigrations(database, dir)

    const now = '2025-01-01T00:00:00.000Z'
    database.exec(`
      INSERT INTO tags (id, display_name) VALUES ('t1', 'Soup'), ('t2', 'Dessert');
      INSERT INTO recipes (id, title, ingredients, instructions, created_at, updated_at, status)
        VALUES ('r1', 'Pho', '[]', '[]', '${now}', '${now}', 'ready'),
               ('r2', 'Draft', '[]', '[]', '${now}', '${now}', 'development');
      INSERT INTO recipe_tags (recipe_id, tag_id) VALUES ('r1', 't1'), ('r2', 't1'), ('r1', 't2');
      INSERT INTO shopping_list (position, text) VALUES (0, 'milk'), (1, 'eggs');
    `)

    copyFileSync(join(migrationsDir, '0006_users.sql'), join(dir, '0006_users.sql'))
    expect(applyMigrations(database, dir)).toEqual(['0006_users.sql'])

    const rows = (sql: string) => database.prepare(sql).all()
    expect(rows('SELECT id, status, owner_id FROM recipes ORDER BY id')).toEqual([
      { id: 'r1', status: 'ready_public', owner_id: null },
      { id: 'r2', status: 'development', owner_id: null },
    ])
    expect(rows('SELECT recipe_id, tag_id FROM recipe_tags ORDER BY recipe_id, tag_id')).toEqual([
      { recipe_id: 'r1', tag_id: 't1' },
      { recipe_id: 'r1', tag_id: 't2' },
      { recipe_id: 'r2', tag_id: 't1' },
    ])
    expect(rows('SELECT position, text FROM shopping_list ORDER BY position')).toEqual([
      { position: 0, text: 'milk' },
      { position: 1, text: 'eggs' },
    ])
    expect(rows('PRAGMA foreign_key_check')).toEqual([])

    // The new schema holds: three statuses, and a tag name per owner
    database.exec(
      "INSERT INTO users (id, handle, identity, created_at) VALUES ('u1', 'aaa', 'a@x', 'n'), ('u2', 'bbb', 'b@x', 'n')"
    )
    expect(() => database.exec("UPDATE recipes SET status = 'ready'")).toThrow(/CHECK/)
    database.exec("UPDATE recipes SET status = 'ready_private' WHERE id = 'r2'")
    database.exec(
      "INSERT INTO tags (id, display_name, owner_id) VALUES ('t3', 'soup', 'u1'), ('t4', 'soup', 'u2')"
    )
    expect(() =>
      database.exec("INSERT INTO tags (id, display_name, owner_id) VALUES ('t5', 'SOUP', 'u1')")
    ).toThrow(/UNIQUE/)
  })

  it('moves the instance feature switches and the contributions flag onto each user', () => {
    const before = readdirSync(migrationsDir).filter((file) => file < '0010')
    for (const file of before) copyFileSync(join(migrationsDir, file), join(dir, file))
    applyMigrations(database, dir)

    database.exec(`
      INSERT INTO users (id, handle, identity, created_at, accepts_contributions)
        VALUES ('u1', 'ann', 'ann@example.com', '2025-01-01', 1),
               ('u2', 'bob', 'bob@example.com', '2025-01-01', 0);
      INSERT INTO config (key, value) VALUES
        ('name', 'Home'), ('feature_ideas', 'false'), ('feature_knowledge', 'true');
    `)

    copyFileSync(join(migrationsDir, '0010_user_features.sql'), join(dir, '0010_user_features.sql'))
    expect(applyMigrations(database, dir)).toEqual(['0010_user_features.sql'])

    const users = database.prepare('SELECT id, features FROM users ORDER BY id').all() as {
      id: string
      features: string
    }[]
    expect(users.map((user) => [user.id, JSON.parse(user.features)])).toEqual([
      ['u1', { ideas: false, knowledge: true, contributions: true }],
      ['u2', { ideas: false, knowledge: true, contributions: false }],
    ])
    expect(database.prepare('SELECT key FROM config ORDER BY key').all()).toEqual([{ key: 'name' }])
    const columns = database.prepare('PRAGMA table_info(users)').all() as { name: string }[]
    expect(columns.map((column) => column.name)).not.toContain('accepts_contributions')
  })

  it('gives a user an empty feature object when the instance never set a switch', () => {
    const before = readdirSync(migrationsDir).filter((file) => file < '0010')
    for (const file of before) copyFileSync(join(migrationsDir, file), join(dir, file))
    applyMigrations(database, dir)
    database.exec(
      "INSERT INTO users (id, handle, identity, created_at) VALUES ('u1', 'ann', 'a@example.com', '2025-01-01')"
    )
    copyFileSync(join(migrationsDir, '0010_user_features.sql'), join(dir, '0010_user_features.sql'))
    applyMigrations(database, dir)
    const row = database.prepare('SELECT features FROM users').get() as { features: string }
    expect(JSON.parse(row.features)).toEqual({ contributions: false })
  })

  it('marks the users who already exist as onboarded and leaves later ones to do it', () => {
    const before = readdirSync(migrationsDir).filter((file) => file < '0012')
    for (const file of before) copyFileSync(join(migrationsDir, file), join(dir, file))
    applyMigrations(database, dir)
    database.exec(
      "INSERT INTO users (id, handle, identity, created_at) VALUES ('u1', 'ann', 'a@example.com', '2025-01-01')"
    )
    copyFileSync(
      join(migrationsDir, '0012_user_onboarding.sql'),
      join(dir, '0012_user_onboarding.sql')
    )
    expect(applyMigrations(database, dir)).toEqual(['0012_user_onboarding.sql'])
    database.exec(
      "INSERT INTO users (id, handle, identity, created_at) VALUES ('u2', 'bob', 'b@example.com', '2026-01-01')"
    )
    const rows = database.prepare('SELECT id, onboarded_at FROM users ORDER BY id').all()
    expect(rows).toEqual([
      { id: 'u1', onboarded_at: '2025-01-01' },
      { id: 'u2', onboarded_at: null },
    ])
  })
})
