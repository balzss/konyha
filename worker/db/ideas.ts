import type { Idea } from '../../shared/types'
import { generateId } from '../../shared/id'
import { toIso } from './util'
import { getOwnedRecipe, insertRecipeStatements, type RecipeJson } from './recipes'
import type { Db, DbStatement } from './types'

type IdeaRow = { id: string; title: string; notes: string; created_at: string }

const toIdea = (row: IdeaRow): Idea => ({
  id: row.id,
  title: row.title,
  notes: JSON.parse(row.notes),
  createdAt: row.created_at,
})

export async function listIdeas(db: Db, ownerId: string): Promise<Idea[]> {
  const { results } = await db
    .prepare('SELECT id, title, notes, created_at FROM ideas WHERE owner_id = ? ORDER BY position')
    .bind(ownerId)
    .all<IdeaRow>()
  return results.map(toIdea)
}

async function getIdea(db: Db, ownerId: string, id: string): Promise<Idea | null> {
  const row = await db
    .prepare('SELECT id, title, notes, created_at FROM ideas WHERE id = ? AND owner_id = ?')
    .bind(id, ownerId)
    .first<IdeaRow>()
  return row ? toIdea(row) : null
}

/** New ideas go to the top of the list. */
export async function createIdea(
  db: Db,
  ownerId: string,
  input: { title: string; notes?: string[] }
): Promise<Idea> {
  const id = generateId()
  await db
    .prepare(
      `INSERT INTO ideas (id, position, title, notes, created_at, owner_id)
       VALUES (?, (SELECT COALESCE(MIN(position), 1) - 1 FROM ideas WHERE owner_id = ?), ?, ?, ?, ?)`
    )
    .bind(
      id,
      ownerId,
      input.title,
      JSON.stringify(input.notes ?? []),
      new Date().toISOString(),
      ownerId
    )
    .run()
  return (await getIdea(db, ownerId, id))!
}

export async function updateIdea(
  db: Db,
  ownerId: string,
  id: string,
  input: { title: string; notes: string[] }
): Promise<Idea | null> {
  const { meta } = await db
    .prepare('UPDATE ideas SET title = ?, notes = ? WHERE id = ? AND owner_id = ?')
    .bind(input.title, JSON.stringify(input.notes), id, ownerId)
    .run()
  return meta.changes > 0 ? getIdea(db, ownerId, id) : null
}

export async function deleteIdea(db: Db, ownerId: string, id: string): Promise<boolean> {
  const { meta } = await db
    .prepare('DELETE FROM ideas WHERE id = ? AND owner_id = ?')
    .bind(id, ownerId)
    .run()
  return meta.changes > 0
}

/** Ranks ideas by their place in `ids`. Ideas left out keep their order, after the listed ones. */
export async function reorderIdeas(db: Db, ownerId: string, ids: string[]): Promise<Idea[]> {
  await db.batch(
    ids.map((id, index) =>
      db
        .prepare('UPDATE ideas SET position = ? WHERE id = ? AND owner_id = ?')
        .bind(index - ids.length, id, ownerId)
    )
  )
  return listIdeas(db, ownerId)
}

/**
 * Turns an idea into an in-development recipe: the title and notes carry over and the idea is
 * removed. Both happen in one batch, so a failure leaves the idea where it was.
 */
export async function developIdea(db: Db, ownerId: string, id: string): Promise<RecipeJson | null> {
  const idea = await getIdea(db, ownerId, id)
  if (!idea) return null
  const recipeId = generateId()
  const now = new Date().toISOString()
  await db.batch([
    ...insertRecipeStatements(
      db,
      ownerId,
      recipeId,
      {
        title: idea.title,
        ingredients: [],
        instructions: [],
        notes: idea.notes,
        status: 'development',
      },
      now,
      now
    ),
    db.prepare('DELETE FROM ideas WHERE id = ? AND owner_id = ?').bind(id, ownerId),
  ])
  return getOwnedRecipe(db, ownerId, recipeId)
}

/**
 * Reverses developIdea: removes the recipe and puts the idea back at `index` in the ranking.
 * Refuses when the recipe has been edited since it was created, so no work is thrown away.
 */
export async function undevelopIdea(
  db: Db,
  ownerId: string,
  recipeId: string,
  idea: Idea,
  index: number
): Promise<'restored' | 'edited'> {
  const recipe = await db
    .prepare('SELECT created_at, updated_at FROM recipes WHERE id = ? AND owner_id = ?')
    .bind(recipeId, ownerId)
    .first<{ created_at: string; updated_at: string }>()
  if (recipe && recipe.created_at !== recipe.updated_at) return 'edited'

  // Already back, e.g. from a double click
  if (await getIdea(db, ownerId, idea.id)) return 'restored'

  const ids = (await listIdeas(db, ownerId)).map((i) => i.id)
  ids.splice(Math.min(Math.max(index, 0), ids.length), 0, idea.id)
  await db.batch([
    db.prepare('DELETE FROM recipes WHERE id = ? AND owner_id = ?').bind(recipeId, ownerId),
    db
      .prepare(
        'INSERT INTO ideas (id, position, title, notes, created_at, owner_id) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .bind(idea.id, 0, idea.title, JSON.stringify(idea.notes), toIso(idea.createdAt), ownerId),
    ...ids.map((id, position) =>
      db
        .prepare('UPDATE ideas SET position = ? WHERE id = ? AND owner_id = ?')
        .bind(position, id, ownerId)
    ),
  ])
  return 'restored'
}

export function ideaStatements(db: Db, ownerId: string, ideas: Idea[]): DbStatement[] {
  return [
    db.prepare('DELETE FROM ideas WHERE owner_id = ?').bind(ownerId),
    ...ideas.map((idea, index) =>
      db
        .prepare(
          'INSERT INTO ideas (id, position, title, notes, created_at, owner_id) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .bind(
          idea.id,
          index,
          idea.title,
          JSON.stringify(idea.notes),
          toIso(idea.createdAt),
          ownerId
        )
    ),
  ]
}
