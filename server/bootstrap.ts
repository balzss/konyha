import { createAuthToken, getUserByIdentity } from '../worker/db'
import { getPasswordHash } from '../worker/db/users'
import type { Db } from '../worker/db/types'
import { hashToken, newToken } from '../worker/tokens'

/**
 * The first start of a builtin-mode server has no account to sign in with. This makes a signup link
 * tied to the admin's email, as long as the admin has no password yet, and returns its path. A
 * fresh link on each start is fine: they all expire, and each is single use.
 */
export async function bootstrapAdminLink(db: Db, adminIdentity: string): Promise<string | null> {
  const admin = await getUserByIdentity(db, adminIdentity)
  if (admin && (await getPasswordHash(db, admin.id))) return null
  const secret = newToken()
  await createAuthToken(db, {
    tokenHash: await hashToken(secret),
    kind: 'signup',
    identity: adminIdentity,
    createdBy: null,
  })
  return `/signup/${secret}`
}
