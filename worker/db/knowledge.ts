import type { KnowledgeEntry } from '../../shared/types'
import { generateId } from '../../shared/id'
import { toIso } from './util'

type KnowledgeRow = {
  id: string
  title: string
  keywords: string
  body: string
  created_at: string
  updated_at: string
}

const COLUMNS = 'id, title, keywords, body, created_at, updated_at'

const toEntry = (row: KnowledgeRow): KnowledgeEntry => ({
  id: row.id,
  title: row.title,
  keywords: row.keywords,
  body: row.body,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
})

type KnowledgeInput = { title: string; keywords: string; body: string }

/** Most recently edited first. */
export async function listEntries(db: D1Database): Promise<KnowledgeEntry[]> {
  const { results } = await db
    .prepare(`SELECT ${COLUMNS} FROM knowledge_entries ORDER BY updated_at DESC, id`)
    .all<KnowledgeRow>()
  return results.map(toEntry)
}

export async function getEntry(db: D1Database, id: string): Promise<KnowledgeEntry | null> {
  const row = await db
    .prepare(`SELECT ${COLUMNS} FROM knowledge_entries WHERE id = ?`)
    .bind(id)
    .first<KnowledgeRow>()
  return row ? toEntry(row) : null
}

export async function createEntry(db: D1Database, input: KnowledgeInput): Promise<KnowledgeEntry> {
  const id = generateId()
  const now = new Date().toISOString()
  await db
    .prepare(`INSERT INTO knowledge_entries (${COLUMNS}) VALUES (?, ?, ?, ?, ?, ?)`)
    .bind(id, input.title, input.keywords, input.body, now, now)
    .run()
  return (await getEntry(db, id))!
}

export async function updateEntry(
  db: D1Database,
  id: string,
  input: KnowledgeInput
): Promise<KnowledgeEntry | null> {
  const { meta } = await db
    .prepare(
      'UPDATE knowledge_entries SET title = ?, keywords = ?, body = ?, updated_at = ? WHERE id = ?'
    )
    .bind(input.title, input.keywords, input.body, new Date().toISOString(), id)
    .run()
  return meta.changes > 0 ? getEntry(db, id) : null
}

export async function deleteEntry(db: D1Database, id: string): Promise<boolean> {
  const { meta } = await db.prepare('DELETE FROM knowledge_entries WHERE id = ?').bind(id).run()
  return meta.changes > 0
}

export function knowledgeStatements(
  db: D1Database,
  entries: KnowledgeEntry[]
): D1PreparedStatement[] {
  return [
    db.prepare('DELETE FROM knowledge_entries'),
    ...entries.map((entry) =>
      db
        .prepare(`INSERT INTO knowledge_entries (${COLUMNS}) VALUES (?, ?, ?, ?, ?, ?)`)
        .bind(
          entry.id,
          entry.title,
          entry.keywords,
          entry.body,
          toIso(entry.createdAt),
          toIso(entry.updatedAt)
        )
    ),
  ]
}
