import {
  sortTags,
  type GroupData,
  type OwnerRef,
  type RecipeStatus,
  type Tag,
} from '../../shared/types'
import { parseStoredIngredients } from '../../shared/ingredients'
import { generateId } from '../../shared/id'
import type { Db, DbStatement } from './types'

/** A recipe as sent over the wire: dates are ISO strings. */
export type RecipeJson = {
  id: string
  /** Null for a recipe that no user has claimed yet */
  ownerId: string | null
  /** Only on a single recipe. Lists carry just `ownerId`. */
  owner?: OwnerRef | null
  title: string
  ingredients: GroupData[]
  instructions: string[]
  notes: string[]
  tags: Tag[]
  archived: boolean
  status: RecipeStatus
  totalTime: string | null
  yield: string | null
  /** Who contributed it, shown next to the recipe */
  guestName: string | null
  createdAt: string
  updatedAt: string
}

export type RecipeInput = {
  title: string
  ingredients: GroupData[]
  instructions: string[]
  notes?: string[]
  tags?: { id: string }[]
  totalTime?: string | null
  yield?: string | null
  guestName?: string | null
  archived?: boolean
  status?: RecipeStatus
}

type RecipeRow = {
  id: string
  owner_id: string | null
  title: string
  ingredients: string
  instructions: string
  notes: string
  total_time: string | null
  yield: string | null
  guest_name: string | null
  archived: number
  status: RecipeStatus
  created_at: string
  updated_at: string
}

/** The tags of one recipe, or of every recipe a user owns. */
async function tagsByRecipe(
  db: Db,
  scope: { recipeId: string } | { ownerId: string }
): Promise<Map<string, Tag[]>> {
  const stmt =
    'recipeId' in scope
      ? db
          .prepare(
            `SELECT rt.recipe_id AS recipe_id, t.id AS id, t.display_name AS display_name
             FROM recipe_tags rt JOIN tags t ON t.id = rt.tag_id
             WHERE rt.recipe_id = ?`
          )
          .bind(scope.recipeId)
      : db
          .prepare(
            `SELECT rt.recipe_id AS recipe_id, t.id AS id, t.display_name AS display_name
             FROM recipe_tags rt
             JOIN tags t ON t.id = rt.tag_id
             JOIN recipes r ON r.id = rt.recipe_id
             WHERE r.owner_id = ?`
          )
          .bind(scope.ownerId)
  const { results } = await stmt.all<{
    recipe_id: string
    id: string
    display_name: string
  }>()

  const map = new Map<string, Tag[]>()
  for (const row of results) {
    const list = map.get(row.recipe_id) ?? []
    list.push({ id: row.id, displayName: row.display_name })
    map.set(row.recipe_id, list)
  }
  for (const [id, list] of map) map.set(id, sortTags(list))
  return map
}

function safeJsonParse(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

const toRecipe = (row: RecipeRow, tags: Tag[]): RecipeJson => ({
  id: row.id,
  ownerId: row.owner_id,
  title: row.title,
  ingredients: parseStoredIngredients(safeJsonParse(row.ingredients)),
  instructions: JSON.parse(row.instructions),
  notes: JSON.parse(row.notes),
  tags,
  archived: Boolean(row.archived),
  status: row.status,
  totalTime: row.total_time,
  yield: row.yield,
  guestName: row.guest_name,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
})

type ListOptions = {
  archived?: boolean
  /** Only the recipes anyone may see. For a page that isn't the viewer's own. */
  publicOnly?: boolean
}

export async function listRecipes(
  db: Db,
  ownerId: string,
  { archived, publicOnly }: ListOptions = {}
): Promise<RecipeJson[]> {
  const conditions = ['owner_id = ?']
  const values: (string | number)[] = [ownerId]
  if (archived !== undefined) {
    conditions.push('archived = ?')
    values.push(archived ? 1 : 0)
  }
  if (publicOnly) conditions.push("status = 'ready_public'")
  const { results } = await db
    .prepare(`SELECT * FROM recipes WHERE ${conditions.join(' AND ')} ORDER BY created_at DESC`)
    .bind(...values)
    .all<RecipeRow>()
  const tags = await tagsByRecipe(db, { ownerId })
  return results.map((row) => toRecipe(row, tags.get(row.id) ?? []))
}

async function withTags(db: Db, row: RecipeRow | null): Promise<RecipeJson | null> {
  if (!row) return null
  const tags = await tagsByRecipe(db, { recipeId: row.id })
  const owner = row.owner_id
    ? await db
        .prepare('SELECT handle, display_name FROM users WHERE id = ?')
        .bind(row.owner_id)
        .first<{ handle: string; display_name: string | null }>()
    : null
  return {
    ...toRecipe(row, tags.get(row.id) ?? []),
    owner: owner ? { handle: owner.handle, displayName: owner.display_name } : null,
  }
}

/**
 * A recipe the viewer may read: their own, or any live public one. Another user's private recipe
 * is simply not found. Pass null for a visitor.
 */
export async function getRecipe(
  db: Db,
  id: string,
  viewerId: string | null
): Promise<RecipeJson | null> {
  const row = await db
    .prepare(
      `SELECT * FROM recipes
       WHERE id = ? AND (owner_id = ? OR (status = 'ready_public' AND archived = 0))`
    )
    .bind(id, viewerId ?? '')
    .first<RecipeRow>()
  return withTags(db, row)
}

/** A recipe the user owns, whatever its status. */
export async function getOwnedRecipe(
  db: Db,
  ownerId: string,
  id: string
): Promise<RecipeJson | null> {
  const row = await db
    .prepare('SELECT * FROM recipes WHERE id = ? AND owner_id = ?')
    .bind(id, ownerId)
    .first<RecipeRow>()
  return withTags(db, row)
}

/** Thrown when a recipe names a tag the user doesn't own. */
export class UnknownTagError extends Error {
  constructor() {
    super('Unknown tag reference')
  }
}

async function assertOwnedTags(db: Db, ownerId: string, tags: { id: string }[]): Promise<void> {
  const ids = [...new Set(tags.map((tag) => tag.id))]
  if (ids.length === 0) return
  const marks = ids.map(() => '?').join(', ')
  const row = await db
    .prepare(`SELECT COUNT(*) AS found FROM tags WHERE owner_id = ? AND id IN (${marks})`)
    .bind(ownerId, ...ids)
    .first<{ found: number }>()
  if (row?.found !== ids.length) throw new UnknownTagError()
}

export function insertRecipeStatements(
  db: Db,
  ownerId: string,
  id: string,
  recipe: RecipeInput,
  createdAt: string,
  updatedAt: string
): DbStatement[] {
  return [
    db
      .prepare(
        `INSERT INTO recipes (id, title, ingredients, instructions, notes, total_time, yield, guest_name, archived, status, created_at, updated_at, owner_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        id,
        recipe.title,
        JSON.stringify(recipe.ingredients),
        JSON.stringify(recipe.instructions),
        JSON.stringify(recipe.notes ?? []),
        recipe.totalTime ?? null,
        recipe.yield ?? null,
        recipe.guestName ?? null,
        recipe.archived ? 1 : 0,
        recipe.status ?? 'development',
        createdAt,
        updatedAt,
        ownerId
      ),
    ...(recipe.tags ?? []).map((tag) =>
      db
        .prepare('INSERT OR IGNORE INTO recipe_tags (recipe_id, tag_id) VALUES (?, ?)')
        .bind(id, tag.id)
    ),
  ]
}

export async function createRecipes(
  db: Db,
  ownerId: string,
  recipes: RecipeInput[]
): Promise<RecipeJson[]> {
  for (const recipe of recipes) await assertOwnedTags(db, ownerId, recipe.tags ?? [])
  const now = new Date().toISOString()
  const ids = recipes.map(() => generateId())
  await db.batch(
    recipes.flatMap((recipe, i) => insertRecipeStatements(db, ownerId, ids[i], recipe, now, now))
  )
  const created = await Promise.all(ids.map((id) => getOwnedRecipe(db, ownerId, id)))
  return created.filter((recipe): recipe is RecipeJson => recipe !== null)
}

export async function updateRecipe(
  db: Db,
  ownerId: string,
  id: string,
  updates: Partial<RecipeInput>
): Promise<RecipeJson | null> {
  const exists = await db
    .prepare('SELECT 1 AS found FROM recipes WHERE id = ? AND owner_id = ?')
    .bind(id, ownerId)
    .first()
  if (!exists) return null
  if (updates.tags !== undefined) await assertOwnedTags(db, ownerId, updates.tags)

  const sets: string[] = []
  const values: (string | number | null)[] = []
  const set = (column: string, value: string | number | null) => {
    sets.push(`${column} = ?`)
    values.push(value)
  }

  if (updates.title !== undefined) set('title', updates.title)
  if (updates.ingredients !== undefined) set('ingredients', JSON.stringify(updates.ingredients))
  if (updates.instructions !== undefined) set('instructions', JSON.stringify(updates.instructions))
  if (updates.notes !== undefined) set('notes', JSON.stringify(updates.notes))
  if (updates.totalTime !== undefined) set('total_time', updates.totalTime)
  if (updates.yield !== undefined) set('yield', updates.yield)
  if (updates.guestName !== undefined) set('guest_name', updates.guestName)
  if (updates.archived !== undefined) set('archived', updates.archived ? 1 : 0)
  if (updates.status !== undefined) set('status', updates.status)
  // Switching between development and ready is bookkeeping, not an edit to the recipe.
  const statusOnly = Object.keys(updates).every(
    (key) => key === 'status' || updates[key as keyof typeof updates] === undefined
  )
  if (!statusOnly) set('updated_at', new Date().toISOString())

  const statements = [
    db
      .prepare(`UPDATE recipes SET ${sets.join(', ')} WHERE id = ? AND owner_id = ?`)
      .bind(...values, id, ownerId),
  ]
  if (updates.tags !== undefined) {
    statements.push(db.prepare('DELETE FROM recipe_tags WHERE recipe_id = ?').bind(id))
    for (const tag of updates.tags) {
      statements.push(
        db
          .prepare('INSERT OR IGNORE INTO recipe_tags (recipe_id, tag_id) VALUES (?, ?)')
          .bind(id, tag.id)
      )
    }
  }
  await db.batch(statements)
  return getOwnedRecipe(db, ownerId, id)
}

export async function deleteRecipe(db: Db, ownerId: string, id: string): Promise<boolean> {
  const result = await db
    .prepare('DELETE FROM recipes WHERE id = ? AND owner_id = ?')
    .bind(id, ownerId)
    .run()
  return result.meta.changes > 0
}
