import Database from 'better-sqlite3'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { getAuthToken } from '../../worker/db'
import { findOrCreateUser, setPasswordHash } from '../../worker/db/users'
import { hashToken } from '../../worker/tokens'
import { bootstrapAdminLink } from '../bootstrap'
import { applyMigrations } from '../migrate'
import { sqliteDb } from '../sqlite'

function freshDb() {
  const database = new Database(':memory:')
  database.pragma('foreign_keys = ON')
  applyMigrations(database, fileURLToPath(new URL('../../migrations', import.meta.url)))
  return sqliteDb(database)
}

describe('bootstrapAdminLink', () => {
  it('makes a signup link tied to the admin when there is no admin yet', async () => {
    const db = freshDb()
    const path = (await bootstrapAdminLink(db, 'admin@example.com'))!
    expect(path).toMatch(/^\/signup\/[A-Za-z0-9_-]{43}$/)
    const token = await getAuthToken(db, await hashToken(path.split('/')[2]), 'signup')
    expect(token).toMatchObject({ identity: 'admin@example.com' })
  })

  it('makes one for an admin who has rows but no password yet', async () => {
    const db = freshDb()
    await findOrCreateUser(db, 'admin@example.com', true)
    expect(await bootstrapAdminLink(db, 'admin@example.com')).not.toBeNull()
  })

  it('makes none once the admin has a password', async () => {
    const db = freshDb()
    const admin = await findOrCreateUser(db, 'admin@example.com', true)
    await setPasswordHash(db, admin.id, 'hash')
    expect(await bootstrapAdminLink(db, 'admin@example.com')).toBeNull()
  })
})
