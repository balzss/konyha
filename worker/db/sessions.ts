import {
  parseStoredBottomNav,
  parseStoredFeatures,
  resolveFeatures,
  type User,
} from '../../shared/types'
import type { Db } from './types'

export const SESSION_DAYS = 30
/** The expiry moves forward only when the session is this old, so most requests don't write. */
const REFRESH_AFTER_MS = 24 * 60 * 60 * 1000

const daysFrom = (now: Date, days: number) =>
  new Date(now.getTime() + days * 24 * 60 * 60 * 1000).toISOString()

export async function createSession(db: Db, tokenHash: string, userId: string, now = new Date()) {
  await db
    .prepare(
      'INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)'
    )
    .bind(tokenHash, userId, now.toISOString(), daysFrom(now, SESSION_DAYS))
    .run()
}

type SessionRow = {
  id: string
  handle: string
  display_name: string | null
  identity: string
  language: string | null
  features: string
  bottom_nav: string | null
  created_at: string
  onboarded_at: string | null
  expires_at: string
}

/** The user a live session belongs to. A session that is still live and a day old gets 30 more days. */
export async function getSessionUser(
  db: Db,
  tokenHash: string,
  now = new Date()
): Promise<User | null> {
  const row = await db
    .prepare(
      `SELECT u.id, u.handle, u.display_name, u.identity, u.language, u.features, u.bottom_nav, u.created_at, u.onboarded_at, s.expires_at
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`
    )
    .bind(tokenHash, now.toISOString())
    .first<SessionRow>()
  if (!row) return null

  const lastRefresh = new Date(row.expires_at).getTime() - SESSION_DAYS * 24 * 60 * 60 * 1000
  if (now.getTime() - lastRefresh > REFRESH_AFTER_MS) {
    await db
      .prepare('UPDATE sessions SET expires_at = ? WHERE token_hash = ?')
      .bind(daysFrom(now, SESSION_DAYS), tokenHash)
      .run()
  }
  return {
    id: row.id,
    handle: row.handle,
    displayName: row.display_name,
    identity: row.identity,
    language: row.language,
    features: resolveFeatures(parseStoredFeatures(row.features)),
    bottomNav: parseStoredBottomNav(row.bottom_nav),
    createdAt: row.created_at,
    onboardedAt: row.onboarded_at,
  }
}

export async function deleteSession(db: Db, tokenHash: string) {
  await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run()
}

/** Signs the user out everywhere. A password change or reset uses it. */
export async function deleteUserSessions(db: Db, userId: string) {
  await db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(userId).run()
}

export async function deleteExpiredSessions(db: Db, now = new Date()) {
  await db.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(now.toISOString()).run()
}
