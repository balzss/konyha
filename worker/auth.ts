import { createRemoteJWKSet, jwtVerify } from 'jose'
import type { MiddlewareHandler } from 'hono'
import type { Me, User } from '../shared/types'
import { getSessionUser } from './db/sessions'
import { findOrCreateUser } from './db/users'
import type { Env } from './env'
import { hashToken } from './tokens'

const keySets = new Map<string, ReturnType<typeof createRemoteJWKSet>>()

function getKeySet(teamDomain: string) {
  let keySet = keySets.get(teamDomain)
  if (!keySet) {
    keySet = createRemoteJWKSet(new URL(`https://${teamDomain}/cdn-cgi/access/certs`))
    keySets.set(teamDomain, keySet)
  }
  return keySet
}

function readToken(req: Request): string | null {
  const header = req.headers.get('cf-access-jwt-assertion')
  if (header) return header
  const match = (req.headers.get('cookie') ?? '').match(/(?:^|;\s*)CF_Authorization=([^;]+)/)
  return match ? match[1] : null
}

export const SESSION_COOKIE = 'konyha_session'

export function readCookie(req: Request, name: string): string | null {
  const match = (req.headers.get('cookie') ?? '').match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`))
  return match ? match[1] : null
}

const DEV_IDENTITY = 'dev@localhost'

const normalizeIdentity = (value: string) => value.trim().toLowerCase()

/** The admin's identity, or '' when none is set. The dev bypass makes its own user the admin. */
export function adminIdentity(env: Env): string {
  if (env.ADMIN_IDENTITY) return normalizeIdentity(env.ADMIN_IDENTITY)
  return env.DEV_AUTH_BYPASS === 'true' ? DEV_IDENTITY : ''
}

export const isAdmin = (env: Env, user: User) =>
  adminIdentity(env) !== '' && user.identity === adminIdentity(env)

const DEFAULT_TRUSTED_HEADER = 'Remote-User'

/** The identity a reverse proxy put in its header, or null when the header is absent or blank. */
function headerIdentity(env: Env, req: Request): string | null {
  const value = req.headers.get(env.TRUSTED_HEADER || DEFAULT_TRUSTED_HEADER)
  return value && value.trim() ? normalizeIdentity(value) : null
}

/** The email in a valid Access token for this app, or null. Fails closed when Access isn't set up. */
async function accessIdentity(env: Env, req: Request): Promise<string | null> {
  if (!env.TEAM_DOMAIN || !env.POLICY_AUD) return null

  const token = readToken(req)
  if (!token) return null

  try {
    const { payload } = await jwtVerify(token, getKeySet(env.TEAM_DOMAIN), {
      issuer: `https://${env.TEAM_DOMAIN}`,
      audience: env.POLICY_AUD,
    })
    // Service tokens carry no email, so they never become users
    return typeof payload.email === 'string' && payload.email.trim()
      ? normalizeIdentity(payload.email)
      : null
  } catch {
    return null
  }
}

/** The identity the request proves, by auth mode. Null for a visitor. */
async function verifiedIdentity(env: Env, req: Request): Promise<string | null> {
  if (env.DEV_AUTH_BYPASS === 'true') return adminIdentity(env)
  switch (env.AUTH_MODE ?? 'cloudflare-access') {
    case 'cloudflare-access':
      return accessIdentity(env, req)
    case 'trusted-header':
      return headerIdentity(env, req)
    default:
      return null
  }
}

/**
 * The user behind the request, or null for a visitor. In the proxy modes a verified identity that
 * has no user yet creates one, so the proxy's policy is the allowlist. Built-in accounts are made by
 * signing up with a link, never by a request alone.
 */
export async function getUser(env: Env, req: Request): Promise<User | null> {
  if (env.FIXED_IDENTITY) {
    return findOrCreateUser(env.DB, normalizeIdentity(env.FIXED_IDENTITY), true)
  }
  if (env.AUTH_MODE === 'builtin' && env.DEV_AUTH_BYPASS !== 'true') {
    const token = readCookie(req, SESSION_COOKIE)
    return token ? getSessionUser(env.DB, await hashToken(token)) : null
  }
  const identity = await verifiedIdentity(env, req)
  if (!identity) return null
  return findOrCreateUser(env.DB, identity, identity === adminIdentity(env))
}

export const toMe = (env: Env, user: User): Me => ({ ...user, isAdmin: isAdmin(env, user) })

export type AppEnv = { Bindings: Env; Variables: { user: User | null } }

export const requireUser: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (!c.var.user) return c.json({ message: 'Unauthorized' }, 401)
  await next()
}

export const requireAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  const user = c.var.user
  if (!user) return c.json({ message: 'Unauthorized' }, 401)
  if (!isAdmin(c.env, user)) return c.json({ message: 'Forbidden' }, 403)
  await next()
}

/**
 * The Access cookie rides along on cross-site requests, so reject state-changing
 * requests whose Origin header names another site.
 */
export const sameOriginWrites: MiddlewareHandler<{ Bindings: Env }> = async (c, next) => {
  const method = c.req.method
  if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
    const origin = c.req.header('origin')
    if (origin && origin !== new URL(c.req.url).origin) {
      return c.json({ message: 'Forbidden' }, 403)
    }
  }
  await next()
}
