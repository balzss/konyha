import { Hono, type Context } from 'hono'
import { deleteCookie, setCookie } from 'hono/cookie'
import { z } from 'zod'
import {
  adminIdentity,
  readCookie,
  requireAdmin,
  requireUser,
  SESSION_COOKIE,
  toMe,
  type AppEnv,
} from './auth'
import { clientIp } from './client-ip'
import * as db from './db'
import { SESSION_DAYS } from './db/sessions'
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from '../shared/auth'
import { hashPassword, verifyPassword } from './password'
import { hashToken, newToken } from './tokens'

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .regex(/^[^\s@]+@[^\s@]+$/, 'Enter an email address')
const newPassword = z.string().min(MIN_PASSWORD_LENGTH).max(MAX_PASSWORD_LENGTH)
const token = z.string().min(1).max(200)

const loginSchema = z.object({ email, password: z.string().max(MAX_PASSWORD_LENGTH) })
const signupSchema = z.object({
  token,
  email,
  password: newPassword,
  language: z.enum(['en', 'hu']).optional(),
})
const resetSchema = z.object({ token, password: newPassword })
const passwordSchema = z.object({
  current: z.string().max(MAX_PASSWORD_LENGTH),
  password: newPassword,
})
const MAX_SIGNUP_LINKS = 10
const linkSchema = z.object({
  email: email.optional(),
  emails: z.array(email).min(1).max(MAX_SIGNUP_LINKS).optional(),
  count: z.number().int().min(1).max(MAX_SIGNUP_LINKS).optional(),
})

const MINUTES = 60
const LOGIN_BY_EMAIL = { limit: 5, window: 15 * MINUTES }
const LOGIN_BY_IP = { limit: 20, window: 15 * MINUTES }
const TOKEN_USE_BY_IP = { limit: 20, window: 60 * MINUTES }
const PASSWORD_BY_USER = { limit: 10, window: 15 * MINUTES }

/** The same message for an unknown email and a wrong password, so a login can't probe for accounts. */
const BAD_LOGIN = { message: 'Wrong email or password' }
const BAD_LINK = { message: 'This link is invalid or has expired' }

/** Checked on every attempt for an unknown email, so it costs the same as a real one. */
let decoyHash: Promise<string> | undefined

export async function tooMany(
  c: Context<AppEnv>,
  checks: { key: string; limit: number; window: number }[]
): Promise<Response | null> {
  for (const { key, limit, window } of checks) {
    const result = await db.rateLimit(c.env.DB, key, limit, window)
    if (!result.allowed) {
      c.header('Retry-After', String(result.retryAfter))
      return c.json({ message: 'Too many attempts. Try again later.' }, 429)
    }
  }
  return null
}

/** Starts a session and sets its cookie. The cookie is Secure whenever the site is on https. */
async function signIn(c: Context<AppEnv>, userId: string) {
  const secret = newToken()
  await db.createSession(c.env.DB, await hashToken(secret), userId)
  setSessionCookie(c, secret)
}

export function setSessionCookie(c: Context<AppEnv>, secret: string) {
  setCookie(c, SESSION_COOKIE, secret, {
    httpOnly: true,
    sameSite: 'Lax',
    secure: new URL(c.req.url).protocol === 'https:',
    path: '/',
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  })
}

/** Account routes exist only in local mode. In the other modes the proxy owns sign-in. */
const localOnly = async (c: Context<AppEnv>, next: () => Promise<void>) => {
  if (c.env.AUTH_MODE !== 'local') return c.json({ message: 'Not found' }, 404)
  await next()
}

export const authRoutes = new Hono<AppEnv>()
authRoutes.use('*', localOnly)

authRoutes.post('/login', async (c) => {
  const { email: identity, password } = loginSchema.parse(await c.req.json())
  const limited = await tooMany(c, [
    { key: `login:ip:${clientIp(c.env, c.req.raw)}`, ...LOGIN_BY_IP },
    { key: `login:email:${identity}`, ...LOGIN_BY_EMAIL },
  ])
  if (limited) return limited

  const user = await db.getUserByIdentity(c.env.DB, identity)
  const stored = user ? await db.getPasswordHash(c.env.DB, user.id) : null
  decoyHash ??= hashPassword(newToken())
  const valid = await verifyPassword(password, stored ?? (await decoyHash))
  if (!user || !stored || !valid) return c.json(BAD_LOGIN, 401)

  await signIn(c, user.id)
  return c.json(toMe(c.env, user))
})

authRoutes.post('/logout', async (c) => {
  const secret = readCookie(c.req.raw, SESSION_COOKIE)
  if (secret) await db.deleteSession(c.env.DB, await hashToken(secret))
  deleteCookie(c, SESSION_COOKIE, { path: '/' })
  return c.json({ ok: true })
})

// What the signup page needs before the person has typed anything: whether the link works, and the
// email it is tied to, if any.
authRoutes.get('/signup/:token', async (c) => {
  const limited = await tooMany(c, [
    { key: `token:ip:${clientIp(c.env, c.req.raw)}`, ...TOKEN_USE_BY_IP },
  ])
  if (limited) return limited
  const link = await db.getAuthToken(c.env.DB, await hashToken(c.req.param('token')), 'signup')
  if (!link) return c.json(BAD_LINK, 404)
  return c.json({ identity: link.identity })
})

authRoutes.post('/signup', async (c) => {
  const body = signupSchema.parse(await c.req.json())
  const limited = await tooMany(c, [
    { key: `token:ip:${clientIp(c.env, c.req.raw)}`, ...TOKEN_USE_BY_IP },
  ])
  if (limited) return limited

  const tokenHash = await hashToken(body.token)
  const link = await db.getAuthToken(c.env.DB, tokenHash, 'signup')
  if (!link) return c.json(BAD_LINK, 400)
  if (link.identity && link.identity !== body.email) {
    return c.json({ message: `This link is for ${link.identity}` }, 400)
  }
  // An open link makes new accounts only. A link tied to an email may also give a password to a
  // user who has none yet, which is how the admin's existing recipes carry over.
  const existing = await db.getUserByIdentity(c.env.DB, body.email)
  if (existing && !link.identity) return c.json({ message: 'That email is already in use' }, 409)

  // Using the link up comes first, so two requests can't both sign up with it
  if (!(await db.consumeAuthToken(c.env.DB, tokenHash, 'signup'))) return c.json(BAD_LINK, 400)
  const user = await db.createLocalUser(
    c.env.DB,
    body.email,
    await hashPassword(body.password),
    body.email === adminIdentity(c.env)
  )
  if (!user) return c.json({ message: 'That email is already in use' }, 409)

  // The language they saw on the signup page. One already set, such as the admin's, stays.
  const withLanguage =
    body.language && !user.language
      ? ((await db.updateUser(c.env.DB, user.id, { language: body.language })) ?? user)
      : user

  await signIn(c, user.id)
  return c.json(toMe(c.env, withLanguage), 201)
})

authRoutes.post('/reset', async (c) => {
  const body = resetSchema.parse(await c.req.json())
  const limited = await tooMany(c, [
    { key: `token:ip:${clientIp(c.env, c.req.raw)}`, ...TOKEN_USE_BY_IP },
  ])
  if (limited) return limited

  const tokenHash = await hashToken(body.token)
  const link = await db.getAuthToken(c.env.DB, tokenHash, 'reset')
  const user = link?.userId ? await db.getUserById(c.env.DB, link.userId) : null
  if (!user || !(await db.consumeAuthToken(c.env.DB, tokenHash, 'reset'))) {
    return c.json(BAD_LINK, 400)
  }

  await db.setPasswordHash(c.env.DB, user.id, await hashPassword(body.password))
  await db.deleteUserSessions(c.env.DB, user.id)
  await signIn(c, user.id)
  return c.json(toMe(c.env, user))
})

authRoutes.post('/password', requireUser, async (c) => {
  const user = c.var.user!
  const body = passwordSchema.parse(await c.req.json())
  const limited = await tooMany(c, [{ key: `password:user:${user.id}`, ...PASSWORD_BY_USER }])
  if (limited) return limited

  const stored = await db.getPasswordHash(c.env.DB, user.id)
  if (!stored || !(await verifyPassword(body.current, stored))) {
    return c.json({ message: 'The current password is wrong' }, 400)
  }
  await db.setPasswordHash(c.env.DB, user.id, await hashPassword(body.password))
  // Every other device signs out. This one gets a new session.
  await db.deleteUserSessions(c.env.DB, user.id)
  await signIn(c, user.id)
  return c.json({ ok: true })
})

/** Admin-made links. The page builds the address from the token, so the server needs no public URL. */
export const adminLinkRoutes = new Hono<AppEnv>()
adminLinkRoutes.use('*', localOnly, requireAdmin)

/** One link per email, or `count` open links (default one) when no email is given. */
adminLinkRoutes.post('/signup-links', async (c) => {
  const body = linkSchema.parse(await c.req.json().catch(() => ({})))
  const emails = [...new Set(body.emails ?? (body.email ? [body.email] : []))]
  const identities: (string | undefined)[] = emails.length
    ? emails
    : Array.from({ length: body.count ?? 1 }, () => undefined)

  const links = []
  for (const identity of identities) {
    const secret = newToken()
    const { expiresAt } = await db.createAuthToken(c.env.DB, {
      tokenHash: await hashToken(secret),
      kind: 'signup',
      identity,
      createdBy: c.var.user!.id,
    })
    links.push({ token: secret, path: `/signup/${secret}`, expiresAt, email: identity ?? null })
  }
  return c.json({ links }, 201)
})

adminLinkRoutes.post('/users/:id/reset-link', async (c) => {
  const user = await db.getUserById(c.env.DB, c.req.param('id'))
  if (!user) return c.json({ message: 'User not found' }, 404)
  // Your own password changes in settings. A link for yourself can't recover anything, because
  // making it needs a session.
  if (user.id === c.var.user!.id) {
    return c.json({ message: 'Change your own password in settings' }, 400)
  }
  const secret = newToken()
  const { expiresAt } = await db.createAuthToken(c.env.DB, {
    tokenHash: await hashToken(secret),
    kind: 'reset',
    userId: user.id,
    createdBy: c.var.user!.id,
  })
  return c.json({ token: secret, path: `/reset/${secret}`, expiresAt }, 201)
})
