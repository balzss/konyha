import type { KnowledgeEntry } from '../../shared/types'
import { generateId } from '../../shared/id'
import { toIso } from './util'
import type { Db, DbStatement } from './types'

type KnowledgeRow = {
  id: string
  title: string
  summary: string
  keywords: string
  body: string
  created_at: string
  updated_at: string
}

const COLUMNS = 'id, title, summary, keywords, body, created_at, updated_at'

const toEntry = (row: KnowledgeRow): KnowledgeEntry => ({
  id: row.id,
  title: row.title,
  summary: row.summary,
  keywords: row.keywords,
  body: row.body,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
})

type KnowledgeInput = { title: string; summary: string; keywords: string; body: string }

/** In the owner's order, lowest position first. */
export async function listEntries(db: Db, ownerId: string): Promise<KnowledgeEntry[]> {
  const { results } = await db
    .prepare(`SELECT ${COLUMNS} FROM knowledge_entries WHERE owner_id = ? ORDER BY position, id`)
    .bind(ownerId)
    .all<KnowledgeRow>()
  return results.map(toEntry)
}

export async function getEntry(
  db: Db,
  ownerId: string,
  id: string
): Promise<KnowledgeEntry | null> {
  const row = await db
    .prepare(`SELECT ${COLUMNS} FROM knowledge_entries WHERE id = ? AND owner_id = ?`)
    .bind(id, ownerId)
    .first<KnowledgeRow>()
  return row ? toEntry(row) : null
}

export async function createEntry(
  db: Db,
  ownerId: string,
  input: KnowledgeInput
): Promise<KnowledgeEntry> {
  const id = generateId()
  const now = new Date().toISOString()
  await db
    .prepare(
      `INSERT INTO knowledge_entries (${COLUMNS}, owner_id, position)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, (SELECT COALESCE(MIN(position), 1) - 1 FROM knowledge_entries WHERE owner_id = ?))`
    )
    .bind(id, input.title, input.summary, input.keywords, input.body, now, now, ownerId, ownerId)
    .run()
  return (await getEntry(db, ownerId, id))!
}

export async function updateEntry(
  db: Db,
  ownerId: string,
  id: string,
  input: KnowledgeInput
): Promise<KnowledgeEntry | null> {
  const { meta } = await db
    .prepare(
      `UPDATE knowledge_entries SET title = ?, summary = ?, keywords = ?, body = ?, updated_at = ?
       WHERE id = ? AND owner_id = ?`
    )
    .bind(
      input.title,
      input.summary,
      input.keywords,
      input.body,
      new Date().toISOString(),
      id,
      ownerId
    )
    .run()
  return meta.changes > 0 ? getEntry(db, ownerId, id) : null
}

export async function deleteEntry(db: Db, ownerId: string, id: string): Promise<boolean> {
  const { meta } = await db
    .prepare('DELETE FROM knowledge_entries WHERE id = ? AND owner_id = ?')
    .bind(id, ownerId)
    .run()
  return meta.changes > 0
}

/** Ranks entries by their place in `ids`. Entries left out keep their order, after the listed ones. */
export async function reorderEntries(
  db: Db,
  ownerId: string,
  ids: string[]
): Promise<KnowledgeEntry[]> {
  // Start below the lowest position in use, so the listed entries come first
  const lowest = await db
    .prepare(
      'SELECT COALESCE(MIN(position), 0) AS lowest FROM knowledge_entries WHERE owner_id = ?'
    )
    .bind(ownerId)
    .first<{ lowest: number }>()
  const start = (lowest?.lowest ?? 0) - ids.length
  await db.batch(
    ids.map((id, index) =>
      db
        .prepare('UPDATE knowledge_entries SET position = ? WHERE id = ? AND owner_id = ?')
        .bind(start + index, id, ownerId)
    )
  )
  return listEntries(db, ownerId)
}

export function knowledgeStatements(
  db: Db,
  ownerId: string,
  entries: KnowledgeEntry[]
): DbStatement[] {
  return [
    db.prepare('DELETE FROM knowledge_entries WHERE owner_id = ?').bind(ownerId),
    ...entries.map((entry, position) =>
      db
        .prepare(
          `INSERT INTO knowledge_entries (${COLUMNS}, owner_id, position) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          entry.id,
          entry.title,
          entry.summary,
          entry.keywords,
          entry.body,
          toIso(entry.createdAt),
          toIso(entry.updatedAt),
          ownerId,
          position
        )
    ),
  ]
}
