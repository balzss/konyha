import { beforeEach, describe, expect, it } from 'vitest'
import app from '../../worker'
import * as db from '../../worker/db'
import type { Env } from '../../worker/env'
import { MIN_PASSWORD_LENGTH } from '../../shared/auth'
import { hashToken, newToken } from '../../worker/tokens'
import { resetData, testEnv, withEnv } from './helpers'

const local = withEnv({ AUTH_MODE: 'local' })

type Options = { method?: string; json?: unknown; cookie?: string; env?: Env }

function call(path: string, { method = 'GET', json, cookie, env = local }: Options = {}) {
  const headers: Record<string, string> = {}
  if (json !== undefined) headers['Content-Type'] = 'application/json'
  if (cookie) headers.Cookie = cookie
  return app.request(
    `https://knyh.test${path}`,
    { method, headers, body: json !== undefined ? JSON.stringify(json) : undefined },
    env
  )
}

const post = (path: string, json: unknown, cookie?: string) =>
  call(path, { method: 'POST', json, cookie })

/** The `name=value` pair of the session cookie a response set, ready to send back. */
const sessionCookie = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(';')[0])
    .find((pair) => pair.startsWith('konyha_session='))

/** A signup link, made the way an admin or the first-start log makes one. */
async function makeLink(identity?: string, now?: Date) {
  const secret = newToken()
  await db.createAuthToken(
    testEnv.DB,
    { tokenHash: await hashToken(secret), kind: 'signup', identity, createdBy: null },
    now
  )
  return secret
}

const PASSWORD = 'correct horse battery'

/** Signs up through a link and returns the session cookie. */
async function signUp(email: string, password = PASSWORD, identity?: string) {
  const token = await makeLink(identity)
  const response = await post('/api/auth/signup', { token, email, password })
  expect(response.status).toBe(201)
  return sessionCookie(response)!
}

const ADMIN = 'owner@example.com'

describe('local accounts', () => {
  beforeEach(resetData)

  it('is off in the other modes', async () => {
    const proxied = withEnv({ AUTH_MODE: 'trusted-header' })
    const response = await call('/api/auth/login', {
      method: 'POST',
      json: { email: ADMIN, password: PASSWORD },
      env: proxied,
    })
    expect(response.status).toBe(404)
  })

  describe('signup', () => {
    it('makes the admin through a link tied to their email, and signs them in', async () => {
      const cookie = await signUp(ADMIN, PASSWORD, ADMIN)
      const me = await (await call('/api/me', { cookie })).json()
      expect(me).toMatchObject({ identity: ADMIN, isAdmin: true })
    })

    it('sets a session cookie that scripts cannot read, and is Secure on https', async () => {
      const token = await makeLink()
      const response = await post('/api/auth/signup', {
        token,
        email: 'a@example.com',
        password: PASSWORD,
      })
      const header = response.headers.getSetCookie().find((c) => c.startsWith('konyha_session='))!
      expect(header).toMatch(/HttpOnly/i)
      expect(header).toMatch(/Secure/i)
      expect(header).toMatch(/SameSite=Lax/i)
    })

    it('uses a link up once', async () => {
      const token = await makeLink()
      const first = await post('/api/auth/signup', {
        token,
        email: 'a@example.com',
        password: PASSWORD,
      })
      const second = await post('/api/auth/signup', {
        token,
        email: 'b@example.com',
        password: PASSWORD,
      })
      expect(first.status).toBe(201)
      expect(second.status).toBe(400)
    })

    it('refuses an expired link', async () => {
      const token = await makeLink(undefined, new Date(Date.now() - 8 * 24 * 60 * 60 * 1000))
      const response = await post('/api/auth/signup', {
        token,
        email: 'a@example.com',
        password: PASSWORD,
      })
      expect(response.status).toBe(400)
    })

    it('refuses a link nobody made', async () => {
      const response = await post('/api/auth/signup', {
        token: 'nope',
        email: 'a@example.com',
        password: PASSWORD,
      })
      expect(response.status).toBe(400)
    })

    it('keeps a link tied to an email to that email, and does not use it up', async () => {
      const token = await makeLink('a@example.com')
      const wrong = await post('/api/auth/signup', {
        token,
        email: 'b@example.com',
        password: PASSWORD,
      })
      expect(wrong.status).toBe(400)
      const right = await post('/api/auth/signup', {
        token,
        email: 'A@Example.com',
        password: PASSWORD,
      })
      expect(right.status).toBe(201)
    })

    it('saves the language chosen on the signup page to the new account', async () => {
      const token = await makeLink()
      const response = await post('/api/auth/signup', {
        token,
        email: 'hu@example.com',
        password: PASSWORD,
        language: 'hu',
      })
      expect(response.status).toBe(201)
      expect(((await response.json()) as { language: string }).language).toBe('hu')
      expect((await db.getUserByIdentity(testEnv.DB, 'hu@example.com'))?.language).toBe('hu')
    })

    it('leaves the language empty when the signup sends none', async () => {
      await signUp('none@example.com')
      expect((await db.getUserByIdentity(testEnv.DB, 'none@example.com'))?.language).toBeNull()
    })

    it('rejects a language the site does not have', async () => {
      const token = await makeLink()
      const response = await post('/api/auth/signup', {
        token,
        email: 'xx@example.com',
        password: PASSWORD,
        language: 'de',
      })
      expect(response.status).toBe(400)
    })

    it('keeps the language an existing user already has', async () => {
      await db.findOrCreateUser(testEnv.DB, ADMIN, true)
      const existing = (await db.getUserByIdentity(testEnv.DB, ADMIN))!
      await db.updateUser(testEnv.DB, existing.id, { language: 'hu' })
      const token = await makeLink(ADMIN)
      const response = await post('/api/auth/signup', {
        token,
        email: ADMIN,
        password: PASSWORD,
        language: 'en',
      })
      expect(response.status).toBe(201)
      expect((await db.getUserByIdentity(testEnv.DB, ADMIN))?.language).toBe('hu')
    })

    it('tells the signup page which email a link is tied to', async () => {
      const bound = await makeLink('a@example.com')
      const open = await makeLink()
      expect(await (await call(`/api/auth/signup/${bound}`)).json()).toEqual({
        identity: 'a@example.com',
      })
      expect(await (await call(`/api/auth/signup/${open}`)).json()).toEqual({ identity: null })
      expect((await call('/api/auth/signup/nope')).status).toBe(404)
    })

    it('does not let an open link take over an existing account', async () => {
      await signUp('a@example.com')
      const token = await makeLink()
      const response = await post('/api/auth/signup', {
        token,
        email: 'a@example.com',
        password: 'another password',
      })
      expect(response.status).toBe(409)
    })

    it('rejects a short password and a bad email without using the link up', async () => {
      const token = await makeLink()
      expect(
        (await post('/api/auth/signup', { token, email: 'a@example.com', password: 'short' }))
          .status
      ).toBe(400)
      expect(
        (await post('/api/auth/signup', { token, email: 'not-an-email', password: PASSWORD }))
          .status
      ).toBe(400)
      expect(
        (await post('/api/auth/signup', { token, email: 'a@example.com', password: PASSWORD }))
          .status
      ).toBe(201)
    })

    it('takes a password of the minimum length and refuses one character less', async () => {
      const token = await makeLink()
      const signup = (password: string) =>
        post('/api/auth/signup', { token, email: 'a@example.com', password })
      expect((await signup('a'.repeat(MIN_PASSWORD_LENGTH - 1))).status).toBe(400)
      expect((await signup('a'.repeat(MIN_PASSWORD_LENGTH))).status).toBe(201)
    })

    it('lets the admin keep rows from before accounts, and nobody else claim them', async () => {
      await testEnv.DB.prepare("INSERT INTO tags (id, display_name) VALUES ('old', 'Old')").run()
      await signUp(ADMIN, PASSWORD, ADMIN)
      const owner = () =>
        testEnv.DB.prepare("SELECT owner_id FROM tags WHERE id = 'old'").first<{
          owner_id: string | null
        }>()
      expect((await owner())?.owner_id).not.toBeNull()

      await testEnv.DB.prepare("UPDATE tags SET owner_id = NULL WHERE id = 'old'").run()
      await signUp('cara@example.com')
      expect((await owner())?.owner_id).toBeNull()
    })

    it('gives an admin who has rows but no password their password', async () => {
      const admin = await db.findOrCreateUser(testEnv.DB, ADMIN, true)
      const cookie = await signUp(ADMIN, PASSWORD, ADMIN)
      expect(await (await call('/api/me', { cookie })).json()).toMatchObject({ id: admin.id })
    })
  })

  describe('login', () => {
    it('signs in with the right password', async () => {
      await signUp('a@example.com')
      const response = await post('/api/auth/login', { email: 'A@example.com', password: PASSWORD })
      expect(response.status).toBe(200)
      const cookie = sessionCookie(response)!
      expect(await (await call('/api/me', { cookie })).json()).toMatchObject({
        identity: 'a@example.com',
      })
    })

    it('answers a wrong password and an unknown email the same way', async () => {
      await signUp('a@example.com')
      const wrong = await post('/api/auth/login', {
        email: 'a@example.com',
        password: 'not the password',
      })
      const unknown = await post('/api/auth/login', {
        email: 'who@example.com',
        password: PASSWORD,
      })
      expect(wrong.status).toBe(401)
      expect(unknown.status).toBe(401)
      expect(await wrong.json()).toEqual(await unknown.json())
    })

    it('does not sign in an account that has no password', async () => {
      await db.findOrCreateUser(testEnv.DB, 'proxy@example.com', false)
      const response = await post('/api/auth/login', {
        email: 'proxy@example.com',
        password: PASSWORD,
      })
      expect(response.status).toBe(401)
    })

    it('blocks an email after five failures, even with the right password', async () => {
      await signUp('a@example.com')
      for (let attempt = 0; attempt < 5; attempt++) {
        expect(
          (await post('/api/auth/login', { email: 'a@example.com', password: 'wrong password' }))
            .status
        ).toBe(401)
      }
      const blocked = await post('/api/auth/login', { email: 'a@example.com', password: PASSWORD })
      expect(blocked.status).toBe(429)
      expect(Number(blocked.headers.get('Retry-After'))).toBeGreaterThan(0)
    })

    it('blocks an address that tries many emails', async () => {
      let last = 0
      for (let attempt = 0; attempt < 21; attempt++) {
        last = (
          await post('/api/auth/login', {
            email: `u${attempt}@example.com`,
            password: 'wrong password',
          })
        ).status
      }
      expect(last).toBe(429)
    })
  })

  describe('sessions', () => {
    it('are visitors without a cookie, and with one nobody issued', async () => {
      expect(await (await call('/api/me')).json()).toBeNull()
      expect(await (await call('/api/me', { cookie: 'konyha_session=forged' })).json()).toBeNull()
      expect((await call('/api/shopping-list')).status).toBe(401)
    })

    it('store only a hash of the cookie', async () => {
      const cookie = await signUp('a@example.com')
      const secret = cookie.split('=')[1]
      const rows = await testEnv.DB.prepare('SELECT token_hash FROM sessions').all<{
        token_hash: string
      }>()
      expect(rows.results).toHaveLength(1)
      expect(rows.results[0].token_hash).not.toBe(secret)
      expect(rows.results[0].token_hash).toBe(await hashToken(secret))
    })

    it('end on logout, even if the old cookie is kept', async () => {
      const cookie = await signUp('a@example.com')
      const response = await post('/api/auth/logout', {}, cookie)
      expect(response.status).toBe(200)
      expect(await (await call('/api/me', { cookie })).json()).toBeNull()
    })

    it('end when revoked in the database', async () => {
      const cookie = await signUp('a@example.com')
      const me = (await (await call('/api/me', { cookie })).json()) as { id: string }
      await db.deleteUserSessions(testEnv.DB, me.id)
      expect(await (await call('/api/me', { cookie })).json()).toBeNull()
    })

    it('stop working when they expire', async () => {
      const cookie = await signUp('a@example.com')
      await testEnv.DB.prepare("UPDATE sessions SET expires_at = '2000-01-01T00:00:00.000Z'").run()
      expect(await (await call('/api/me', { cookie })).json()).toBeNull()
    })

    it('renew the cookie and the expiry of a signed-in visitor, but not on the auth routes', async () => {
      const cookie = await signUp('a@example.com')
      const secret = cookie.split('=')[1]
      const old = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString()
      await testEnv.DB.prepare('UPDATE sessions SET expires_at = ?').bind(old).run()

      const visit = await call('/api/me', { cookie })
      expect(sessionCookie(visit)).toBe(cookie)
      const row = await testEnv.DB.prepare('SELECT expires_at FROM sessions').first<{
        expires_at: string
      }>()
      expect(row!.expires_at > old).toBe(true)

      const logout = await post('/api/auth/logout', {}, cookie)
      expect(sessionCookie(logout)).not.toBe(`konyha_session=${secret}`)
    })
  })

  describe('password', () => {
    it('changes with the current one, signs out other devices and keeps this one', async () => {
      const first = await signUp('a@example.com')
      const second = sessionCookie(
        await post('/api/auth/login', { email: 'a@example.com', password: PASSWORD })
      )!

      const wrong = await post(
        '/api/auth/password',
        { current: 'not it', password: 'a brand new password' },
        first
      )
      expect(wrong.status).toBe(400)

      const changed = await post(
        '/api/auth/password',
        { current: PASSWORD, password: 'a brand new password' },
        first
      )
      expect(changed.status).toBe(200)
      const kept = sessionCookie(changed)!
      expect(await (await call('/api/me', { cookie: second })).json()).toBeNull()
      expect(await (await call('/api/me', { cookie: kept })).json()).toMatchObject({
        identity: 'a@example.com',
      })

      expect(
        (await post('/api/auth/login', { email: 'a@example.com', password: PASSWORD })).status
      ).toBe(401)
      expect(
        (
          await post('/api/auth/login', {
            email: 'a@example.com',
            password: 'a brand new password',
          })
        ).status
      ).toBe(200)
    })

    it('needs a signed-in user', async () => {
      const response = await post('/api/auth/password', {
        current: PASSWORD,
        password: 'a brand new password',
      })
      expect(response.status).toBe(401)
    })
  })

  describe('admin links', () => {
    it('lets only the admin make signup and reset links', async () => {
      const admin = await signUp(ADMIN, PASSWORD, ADMIN)
      const cara = await signUp('cara@example.com')
      const caraId = ((await (await call('/api/me', { cookie: cara })).json()) as { id: string }).id

      expect((await post('/api/admin/signup-links', {})).status).toBe(401)
      expect((await post('/api/admin/signup-links', {}, cara)).status).toBe(403)
      expect((await post(`/api/admin/users/${caraId}/reset-link`, {}, cara)).status).toBe(403)

      const link = await post('/api/admin/signup-links', {}, admin)
      expect(link.status).toBe(201)
      expect(await link.json()).toMatchObject({
        links: [{ path: expect.stringMatching(/^\/signup\/.{20,}$/), email: null }],
      })
    })

    it('makes several signup links at once, for emails or open', async () => {
      const admin = await signUp(ADMIN, PASSWORD, ADMIN)

      const tied = await post(
        '/api/admin/signup-links',
        { emails: ['Dan@example.com', 'eve@example.com', 'dan@example.com'] },
        admin
      )
      const { links } = (await tied.json()) as { links: { email: string; token: string }[] }
      expect(links.map((link) => link.email)).toEqual(['dan@example.com', 'eve@example.com'])
      expect(new Set(links.map((link) => link.token)).size).toBe(2)

      const open = await post('/api/admin/signup-links', { count: 3 }, admin)
      expect(((await open.json()) as { links: unknown[] }).links).toHaveLength(3)

      expect((await post('/api/admin/signup-links', { count: 11 }, admin)).status).toBe(400)
      expect((await post('/api/admin/signup-links', { emails: ['nope'] }, admin)).status).toBe(400)
    })

    it('marks the admin in the user list', async () => {
      const admin = await signUp(ADMIN, PASSWORD, ADMIN)
      await signUp('cara@example.com')
      const users = (await (await call('/api/admin/users', { cookie: admin })).json()) as {
        identity: string
        isAdmin: boolean
      }[]
      expect(users.map((user) => [user.identity, user.isAdmin])).toEqual([
        [ADMIN, true],
        ['cara@example.com', false],
      ])
    })

    it('makes a signup link a new person can use, once', async () => {
      const admin = await signUp(ADMIN, PASSWORD, ADMIN)
      const {
        links: [{ token }],
      } = (await (
        await post('/api/admin/signup-links', { email: 'dan@example.com' }, admin)
      ).json()) as { links: { token: string }[] }
      const used = await post('/api/auth/signup', {
        token,
        email: 'dan@example.com',
        password: PASSWORD,
      })
      expect(used.status).toBe(201)
      const again = await post('/api/auth/signup', {
        token,
        email: 'dan@example.com',
        password: PASSWORD,
      })
      expect(again.status).toBe(400)
    })

    it('makes a reset link that sets a new password, signs out old sessions and works once', async () => {
      const admin = await signUp(ADMIN, PASSWORD, ADMIN)
      const cara = await signUp('cara@example.com')
      const caraId = ((await (await call('/api/me', { cookie: cara })).json()) as { id: string }).id

      const { token } = (await (
        await post(`/api/admin/users/${caraId}/reset-link`, {}, admin)
      ).json()) as {
        token: string
      }
      const reset = await post('/api/auth/reset', { token, password: 'a brand new password' })
      expect(reset.status).toBe(200)
      expect(await (await call('/api/me', { cookie: cara })).json()).toBeNull()
      expect(await (await call('/api/me', { cookie: sessionCookie(reset)! })).json()).toMatchObject(
        { id: caraId }
      )
      expect(
        (
          await post('/api/auth/login', {
            email: 'cara@example.com',
            password: 'a brand new password',
          })
        ).status
      ).toBe(200)

      const again = await post('/api/auth/reset', { token, password: 'yet another password' })
      expect(again.status).toBe(400)
    })

    it('does not take a signup link as a reset link', async () => {
      const token = await makeLink()
      const response = await post('/api/auth/reset', { token, password: 'a brand new password' })
      expect(response.status).toBe(400)
    })

    it('answers 404 for a user who does not exist', async () => {
      const admin = await signUp(ADMIN, PASSWORD, ADMIN)
      expect((await post('/api/admin/users/nobody/reset-link', {}, admin)).status).toBe(404)
    })

    it("doesn't make a reset link for the signed-in admin", async () => {
      const admin = await signUp(ADMIN, PASSWORD, ADMIN)
      const adminId = ((await (await call('/api/me', { cookie: admin })).json()) as { id: string })
        .id
      expect((await post(`/api/admin/users/${adminId}/reset-link`, {}, admin)).status).toBe(400)
    })

    it('removes a user, ending their session and ruling out their login and reset link', async () => {
      const admin = await signUp(ADMIN, PASSWORD, ADMIN)
      const cara = await signUp('cara@example.com')
      const caraId = ((await (await call('/api/me', { cookie: cara })).json()) as { id: string }).id
      const { token } = (await (
        await post(`/api/admin/users/${caraId}/reset-link`, {}, admin)
      ).json()) as { token: string }

      const removed = await call(`/api/admin/users/${caraId}`, { method: 'DELETE', cookie: admin })
      expect(removed.status).toBe(200)

      expect(await (await call('/api/me', { cookie: cara })).json()).toBeNull()
      expect(
        (await post('/api/auth/login', { email: 'cara@example.com', password: PASSWORD })).status
      ).toBe(401)
      expect(
        (await post('/api/auth/reset', { token, password: 'a brand new password' })).status
      ).toBe(400)
    })
  })

  it('refuses writes from another site', async () => {
    const cookie = await signUp('a@example.com')
    const response = await app.request(
      'https://knyh.test/api/tags',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookie,
          Origin: 'https://evil.example',
        },
        body: JSON.stringify({ displayName: 'cross-site' }),
      },
      local
    )
    expect(response.status).toBe(403)
  })
})
