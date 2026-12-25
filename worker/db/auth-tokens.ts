import type { Db } from './types'

export type AuthTokenKind = 'signup' | 'reset'

export const AUTH_TOKEN_DAYS = 7

export type AuthToken = {
  kind: AuthTokenKind
  userId: string | null
  identity: string | null
}

type TokenRow = { kind: AuthTokenKind; user_id: string | null; identity: string | null }

export async function createAuthToken(
  db: Db,
  token: {
    tokenHash: string
    kind: AuthTokenKind
    userId?: string
    identity?: string
    createdBy: string | null
  },
  now = new Date()
): Promise<{ expiresAt: string }> {
  const expiresAt = new Date(now.getTime() + AUTH_TOKEN_DAYS * 24 * 60 * 60 * 1000).toISOString()
  await db
    .prepare(
      `INSERT INTO auth_tokens (token_hash, kind, user_id, identity, created_by, created_at, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      token.tokenHash,
      token.kind,
      token.userId ?? null,
      token.identity ?? null,
      token.createdBy,
      now.toISOString(),
      expiresAt
    )
    .run()
  return { expiresAt }
}

/** The token when it is of this kind, unused and not expired. Reading it doesn't use it up. */
export async function getAuthToken(
  db: Db,
  tokenHash: string,
  kind: AuthTokenKind,
  now = new Date()
): Promise<AuthToken | null> {
  const row = await db
    .prepare(
      `SELECT kind, user_id, identity FROM auth_tokens
       WHERE token_hash = ? AND kind = ? AND used_at IS NULL AND expires_at > ?`
    )
    .bind(tokenHash, kind, now.toISOString())
    .first<TokenRow>()
  return row ? { kind: row.kind, userId: row.user_id, identity: row.identity } : null
}

/** Uses the token up. True for exactly one caller, even when several race. */
export async function consumeAuthToken(
  db: Db,
  tokenHash: string,
  kind: AuthTokenKind,
  now = new Date()
): Promise<boolean> {
  const { meta } = await db
    .prepare(
      `UPDATE auth_tokens SET used_at = ?
       WHERE token_hash = ? AND kind = ? AND used_at IS NULL AND expires_at > ?`
    )
    .bind(now.toISOString(), tokenHash, kind, now.toISOString())
    .run()
  return meta.changes === 1
}
