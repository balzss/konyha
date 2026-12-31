import { generateId } from '../../shared/id'
import {
  CONTRIBUTION_LIMITS,
  type Contribution,
  type ContributionDraft,
  type RecipeStatus,
} from '../../shared/types'
import { insertRecipeStatements, getOwnedRecipe, type RecipeJson } from './recipes'
import type { Db } from './types'

type ContributionRow = {
  id: string
  owner_id: string
  guest_name: string
  data: string
  created_at: string
}

// Rows stored with `keepPrivate` read as its opposite, so a guest's choice carries over
const toContribution = (row: ContributionRow): Contribution => {
  const { keepPrivate, ...draft } = JSON.parse(row.data) as Omit<
    ContributionDraft,
    'allowPublic'
  > & {
    allowPublic?: boolean
    keepPrivate?: boolean
  }
  return {
    ...draft,
    allowPublic: draft.allowPublic ?? keepPrivate === false,
    id: row.id,
    guestName: row.guest_name,
    createdAt: row.created_at,
  }
}

export async function countContributions(db: Db, ownerId: string): Promise<number> {
  const row = await db
    .prepare('SELECT COUNT(*) AS total FROM contributions WHERE owner_id = ?')
    .bind(ownerId)
    .first<{ total: number }>()
  return row?.total ?? 0
}

export async function listContributions(db: Db, ownerId: string): Promise<Contribution[]> {
  const { results } = await db
    .prepare('SELECT * FROM contributions WHERE owner_id = ? ORDER BY created_at DESC, id DESC')
    .bind(ownerId)
    .all<ContributionRow>()
  return results.map(toContribution)
}

/**
 * Stores a guest's submission for one user. Null when that user already holds the most pending
 * submissions allowed. The cap is checked in the insert itself, so concurrent submissions can't
 * both squeeze past it.
 */
export async function createContribution(
  db: Db,
  ownerId: string,
  guestName: string,
  draft: ContributionDraft
): Promise<string | null> {
  const id = generateId()
  const { meta } = await db
    .prepare(
      `INSERT INTO contributions (id, owner_id, guest_name, data, created_at)
       SELECT ?, ?, ?, ?, ?
       WHERE (SELECT COUNT(*) FROM contributions WHERE owner_id = ?) < ?`
    )
    .bind(
      id,
      ownerId,
      guestName,
      JSON.stringify(draft),
      new Date().toISOString(),
      ownerId,
      CONTRIBUTION_LIMITS.pending
    )
    .run()
  return meta.changes === 1 ? id : null
}

export async function deleteContribution(db: Db, ownerId: string, id: string): Promise<boolean> {
  const { meta } = await db
    .prepare('DELETE FROM contributions WHERE id = ? AND owner_id = ?')
    .bind(id, ownerId)
    .run()
  return meta.changes > 0
}

/**
 * Turns a submission into one of the owner's recipes and removes it from the inbox. Null when the
 * submission isn't theirs or is already gone. The recipe takes the submission's id, so a second
 * publish that raced the first hits the primary key, its batch rolls back, and no second recipe
 * appears.
 */
export async function publishContribution(
  db: Db,
  ownerId: string,
  id: string,
  status: RecipeStatus
): Promise<RecipeJson | null> {
  const row = await db
    .prepare('SELECT * FROM contributions WHERE id = ? AND owner_id = ?')
    .bind(id, ownerId)
    .first<ContributionRow>()
  if (!row) return null
  const draft = toContribution(row)
  const now = new Date().toISOString()
  try {
    await db.batch([
      ...insertRecipeStatements(
        db,
        ownerId,
        id,
        {
          title: draft.title,
          ingredients: draft.ingredients,
          instructions: draft.instructions,
          notes: draft.notes,
          totalTime: draft.totalTime,
          yield: draft.yield,
          guestName: draft.guestName,
          status,
        },
        now,
        now
      ),
      db.prepare('DELETE FROM contributions WHERE id = ? AND owner_id = ?').bind(id, ownerId),
    ])
  } catch (error) {
    if (error instanceof Error && /UNIQUE constraint failed: recipes\./i.test(error.message)) {
      return null
    }
    throw error
  }
  return getOwnedRecipe(db, ownerId, id)
}
