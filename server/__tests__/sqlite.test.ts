import { beforeEach, describe, expect, it } from 'vitest'
import Database from 'better-sqlite3'
import { fileURLToPath } from 'node:url'
import { applyMigrations } from '../migrate'
import { sqliteDb } from '../sqlite'
import type { Db } from '../../worker/db/types'
import {
  createRecipes,
  deleteRecipe,
  getRecipe,
  listRecipes,
  UnknownTagError,
} from '../../worker/db/recipes'
import { findOrCreateUser } from '../../worker/db/users'
import { createTag, listTags } from '../../worker/db/tags'
import { createIdea, developIdea, listIdeas } from '../../worker/db/ideas'
import { exportAll, importAll } from '../../worker/db/transfer'

const migrationsDir = fileURLToPath(new URL('../../migrations', import.meta.url))

let raw: Database.Database
let db: Db
let ownerId: string

beforeEach(async () => {
  raw = new Database(':memory:')
  raw.pragma('foreign_keys = ON')
  applyMigrations(raw, migrationsDir)
  db = sqliteDb(raw)
  ownerId = (await findOrCreateUser(db, 'owner@example.com', false)).id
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
    await createTag(db, ownerId, 'soup')
    const { meta } = await db.prepare('DELETE FROM tags').run()
    expect(meta.changes).toBe(1)
  })

  it('runs a statement with no bound values', async () => {
    const { results } = await db.prepare('SELECT COUNT(*) AS n FROM tags').all<{ n: number }>()
    expect(results).toEqual([{ n: 0 }])
  })
})

describe('batch', () => {
  it('rolls back every statement when one fails', async () => {
    const insert = db.prepare('INSERT INTO tags (id, display_name, owner_id) VALUES (?, ?, ?)')
    await expect(
      db.batch([insert.bind('a', 'one', ownerId), insert.bind('b', 'one', ownerId)])
    ).rejects.toThrow(/UNIQUE/)
    expect(await listTags(db, ownerId)).toEqual([])
  })

  it('rejects statements from another database', async () => {
    const other = sqliteDb(new Database(':memory:'))
    await expect(db.batch([other.prepare('SELECT 1')])).rejects.toThrow(/only accepts/)
  })

  it('develops an idea into a recipe in one step', async () => {
    const idea = await createIdea(db, ownerId, { title: 'Ramen', notes: ['try miso'] })
    const recipe = await developIdea(db, ownerId, idea.id)
    expect(recipe?.title).toBe('Ramen')
    expect(recipe?.notes).toEqual(['try miso'])
    expect(await listIdeas(db, ownerId)).toEqual([])
  })
})

describe('constraints', () => {
  it('cascades a recipe delete to its tags and fails on an unknown tag', async () => {
    const tag = await createTag(db, ownerId, 'soup')
    const [recipe] = await createRecipes(db, ownerId, [
      {
        title: 'Pho',
        ingredients: [],
        instructions: [],
        tags: [{ id: tag.id }],
        status: 'ready_public',
      },
    ])
    expect((await listTags(db, ownerId))[0].recipeCount).toBe(1)
    expect(await deleteRecipe(db, ownerId, recipe.id)).toBe(true)
    expect((await listTags(db, ownerId))[0].recipeCount).toBe(0)
    await expect(
      createRecipes(db, ownerId, [
        { title: 'Bad', ingredients: [], instructions: [], tags: [{ id: 'nope' }] },
      ])
    ).rejects.toThrow(UnknownTagError)
    // The foreign key still guards rows written without the check
    await expect(
      db.prepare('INSERT INTO recipe_tags (recipe_id, tag_id) VALUES (?, ?)').bind('x', 'y').run()
    ).rejects.toThrow(/FOREIGN KEY/)
  })

  it('rejects a duplicate tag name regardless of case, with the message the API matches on', async () => {
    await createTag(db, ownerId, 'Soup')
    await expect(createTag(db, ownerId, 'soup')).rejects.toThrow(/UNIQUE constraint failed: tags\./)
  })
})

describe('export and import', () => {
  it('round-trips the data', async () => {
    const tag = await createTag(db, ownerId, 'soup')
    await createRecipes(db, ownerId, [
      {
        title: 'Pho',
        ingredients: [{ label: '', items: ['noodles'] }],
        instructions: ['boil'],
        tags: [{ id: tag.id }],
        archived: true,
      },
    ])
    const user = (await findOrCreateUser(db, 'owner@example.com', false))!
    const exported = await exportAll(db, user)

    const fresh = new Database(':memory:')
    fresh.pragma('foreign_keys = ON')
    applyMigrations(fresh, migrationsDir)
    const target = sqliteDb(fresh)
    const targetUser = await findOrCreateUser(target, 'owner@example.com', true)
    await importAll(target, targetUser, exported, true)

    expect(await exportAll(target, targetUser)).toEqual(exported)
    const [recipe] = await listRecipes(target, targetUser.id)
    expect(await getRecipe(target, recipe.id, targetUser.id)).toMatchObject(recipe)
    expect(recipe.archived).toBe(true)
  })
})
