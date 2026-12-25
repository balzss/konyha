import { sortTags, type Tag, type TagWithCount } from '../../shared/types'
import { generateId } from '../../shared/id'
import type { Db } from './types'

/**
 * A user's tags, each with the number of their live ready recipes. `publicOnly` is for pages that
 * aren't the viewer's own: it counts public recipes only and leaves out tags with none, so a
 * private tag name never shows.
 */
export async function listTags(
  db: Db,
  ownerId: string,
  { publicOnly = false }: { publicOnly?: boolean } = {}
): Promise<TagWithCount[]> {
  const statuses = publicOnly ? "'ready_public'" : "'ready_private', 'ready_public'"
  const { results } = await db
    .prepare(
      `SELECT t.id, t.display_name, COUNT(r.id) AS recipe_count
       FROM tags t
       LEFT JOIN recipe_tags rt ON rt.tag_id = t.id
       LEFT JOIN recipes r ON r.id = rt.recipe_id AND r.archived = 0 AND r.status IN (${statuses})
       WHERE t.owner_id = ?
       GROUP BY t.id
       ${publicOnly ? 'HAVING COUNT(r.id) > 0' : ''}
       ORDER BY t.display_name`
    )
    .bind(ownerId)
    .all<{ id: string; display_name: string; recipe_count: number }>()
  return sortTags(
    results.map((row) => ({
      id: row.id,
      displayName: row.display_name,
      recipeCount: row.recipe_count,
    }))
  )
}

export async function createTag(db: Db, ownerId: string, displayName: string): Promise<Tag> {
  const id = generateId()
  await db
    .prepare('INSERT INTO tags (id, display_name, owner_id) VALUES (?, ?, ?)')
    .bind(id, displayName, ownerId)
    .run()
  return { id, displayName }
}

export async function renameTag(
  db: Db,
  ownerId: string,
  id: string,
  displayName: string
): Promise<Tag | null> {
  const result = await db
    .prepare('UPDATE tags SET display_name = ? WHERE id = ? AND owner_id = ?')
    .bind(displayName, id, ownerId)
    .run()
  return result.meta.changes > 0 ? { id, displayName } : null
}

/** Deleting a tag removes it from every recipe through the ON DELETE CASCADE on recipe_tags. */
export async function deleteTag(db: Db, ownerId: string, id: string): Promise<boolean> {
  const result = await db
    .prepare('DELETE FROM tags WHERE id = ? AND owner_id = ?')
    .bind(id, ownerId)
    .run()
  return result.meta.changes > 0
}

/** Case-insensitive name check among the user's tags, ignoring the tag with `exceptId`. */
export async function tagNameTaken(
  db: Db,
  ownerId: string,
  name: string,
  exceptId?: string
): Promise<boolean> {
  const row = await db
    .prepare('SELECT id FROM tags WHERE owner_id = ? AND display_name = ? AND id != ?')
    .bind(ownerId, name, exceptId ?? '')
    .first()
  return row !== null
}
