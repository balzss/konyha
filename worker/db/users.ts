import { generateId } from '../../shared/id'
import { randomHandle } from '../../shared/handle'
import {
  parseStoredBottomNav,
  parseStoredFeatures,
  resolveFeatures,
  type BottomNavKey,
  type Features,
  type User,
} from '../../shared/types'
import type { Db } from './types'

type UserRow = {
  id: string
  handle: string
  display_name: string | null
  identity: string
  language: string | null
  features: string
  bottom_nav: string | null
  created_at: string
  onboarded_at: string | null
}

const COLUMNS =
  'id, handle, display_name, identity, language, features, bottom_nav, created_at, onboarded_at'

const toUser = (row: UserRow): User => ({
  id: row.id,
  handle: row.handle,
  displayName: row.display_name,
  identity: row.identity,
  language: row.language,
  features: resolveFeatures(parseStoredFeatures(row.features)),
  bottomNav: parseStoredBottomNav(row.bottom_nav),
  createdAt: row.created_at,
  onboardedAt: row.onboarded_at,
})

export async function getUserByIdentity(db: Db, identity: string): Promise<User | null> {
  const row = await db
    .prepare(`SELECT ${COLUMNS} FROM users WHERE identity = ?`)
    .bind(identity)
    .first<UserRow>()
  return row ? toUser(row) : null
}

export async function getUserByHandle(db: Db, handle: string): Promise<User | null> {
  const row = await db
    .prepare(`SELECT ${COLUMNS} FROM users WHERE handle = ?`)
    .bind(handle)
    .first<UserRow>()
  return row ? toUser(row) : null
}

export async function getUserById(db: Db, id: string): Promise<User | null> {
  const row = await db
    .prepare(`SELECT ${COLUMNS} FROM users WHERE id = ?`)
    .bind(id)
    .first<UserRow>()
  return row ? toUser(row) : null
}

export async function listUsers(db: Db): Promise<User[]> {
  const { results } = await db
    .prepare(`SELECT ${COLUMNS} FROM users ORDER BY created_at, id`)
    .all<UserRow>()
  return results.map(toUser)
}

/** The only user, when exactly one exists. A single-user site opens on that user's recipes. */
export async function getSoleUser(db: Db): Promise<User | null> {
  const { results } = await db.prepare(`SELECT ${COLUMNS} FROM users LIMIT 2`).all<UserRow>()
  return results.length === 1 ? toUser(results[0]) : null
}

/**
 * Finds the user for a verified identity, creating them on first sign-in. Creating the admin also
 * claims every row that has no owner yet and gives them the site language that was set before
 * users existed. The claim looks the user up by identity, so a request that lost a creation race
 * claims the rows for the same user.
 */
export async function findOrCreateUser(db: Db, identity: string, isAdmin: boolean): Promise<User> {
  const existing = await getUserByIdentity(db, identity)
  if (existing) return existing

  const owner = '(SELECT id FROM users WHERE identity = ?)'
  const claim = (table: string) =>
    db.prepare(`UPDATE ${table} SET owner_id = ${owner} WHERE owner_id IS NULL`).bind(identity)

  await db.batch([
    db
      .prepare('INSERT OR IGNORE INTO users (id, handle, identity, created_at) VALUES (?, ?, ?, ?)')
      .bind(generateId(), randomHandle(), identity, new Date().toISOString()),
    ...(isAdmin
      ? [
          claim('tags'),
          claim('recipes'),
          claim('shopping_list'),
          claim('ideas'),
          claim('knowledge_entries'),
          db
            .prepare(
              `UPDATE users SET language = (SELECT value FROM config WHERE key = 'language')
               WHERE identity = ? AND language IS NULL`
            )
            .bind(identity),
        ]
      : []),
  ])
  return (await getUserByIdentity(db, identity))!
}

/**
 * Removes a user with everything they own. The owner columns have no ON DELETE rule, so each table
 * is cleared first, in one batch. Sessions and auth tokens go with the user row. The tables are the
 * ones `findOrCreateUser` claims, so a new owned table belongs in both places. False when no such
 * user exists.
 */
export async function deleteUser(db: Db, id: string): Promise<boolean> {
  const user = await getUserById(db, id)
  if (!user) return false
  const owned = (table: string) => db.prepare(`DELETE FROM ${table} WHERE owner_id = ?`).bind(id)
  await db.batch([
    owned('contributions'),
    owned('recipes'),
    owned('tags'),
    owned('shopping_list'),
    owned('ideas'),
    owned('knowledge_entries'),
    db
      .prepare('DELETE FROM rate_limits WHERE key IN (?, ?)')
      .bind(`login:email:${user.identity}`, `password:user:${id}`),
    db.prepare('DELETE FROM users WHERE id = ?').bind(id),
  ])
  return true
}

export async function handleTaken(db: Db, handle: string, exceptId: string): Promise<boolean> {
  const row = await db
    .prepare('SELECT id FROM users WHERE handle = ? AND id != ?')
    .bind(handle, exceptId)
    .first()
  return row !== null
}

type ProfileUpdates = {
  handle?: string
  displayName?: string | null
  language?: string
  /** Merged into the switches the user already has */
  features?: Partial<Features>
  /** Replaces the user's bottom bar */
  bottomNav?: BottomNavKey[]
}

export async function updateUser(
  db: Db,
  id: string,
  updates: ProfileUpdates
): Promise<User | null> {
  const sets: string[] = []
  const values: (string | number | null)[] = []
  const set = (column: string, value: string | number | null) => {
    sets.push(`${column} = ?`)
    values.push(value)
  }
  if (updates.handle !== undefined) set('handle', updates.handle)
  if (updates.displayName !== undefined) set('display_name', updates.displayName)
  if (updates.language !== undefined) set('language', updates.language)
  if (updates.features !== undefined) {
    // One statement merges the patch, so two edits at once can't overwrite each other
    sets.push('features = json_patch(features, ?)')
    values.push(JSON.stringify(updates.features))
  }
  if (updates.bottomNav !== undefined) set('bottom_nav', JSON.stringify(updates.bottomNav))
  if (sets.length > 0) {
    await db
      .prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`)
      .bind(...values, id)
      .run()
  }
  return getUserById(db, id)
}

/** Marks the first-run setup as done. A user who already finished it keeps the first time. */
export async function markOnboarded(db: Db, id: string): Promise<User | null> {
  await db
    .prepare('UPDATE users SET onboarded_at = ? WHERE id = ? AND onboarded_at IS NULL')
    .bind(new Date().toISOString(), id)
    .run()
  return getUserById(db, id)
}

export async function getPasswordHash(db: Db, userId: string): Promise<string | null> {
  const row = await db
    .prepare('SELECT password_hash FROM users WHERE id = ?')
    .bind(userId)
    .first<{ password_hash: string | null }>()
  return row?.password_hash ?? null
}

export async function setPasswordHash(db: Db, userId: string, hash: string) {
  await db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').bind(hash, userId).run()
}

/**
 * Gives a new built-in account its password. A user who already has a password is never touched, so
 * two signups for one email can't overwrite each other. A user without one, such as the admin's
 * rows from before built-in accounts, takes the password, which keeps their data. Null when the
 * identity already has a password.
 */
export async function createLocalUser(
  db: Db,
  identity: string,
  passwordHash: string,
  isAdmin: boolean
): Promise<User | null> {
  const user = await findOrCreateUser(db, identity, isAdmin)
  const { meta } = await db
    .prepare('UPDATE users SET password_hash = ? WHERE id = ? AND password_hash IS NULL')
    .bind(passwordHash, user.id)
    .run()
  return meta.changes === 1 ? user : null
}
