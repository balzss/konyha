import { beforeEach, describe, expect, it } from 'vitest'
import { asUser, call, resetData, siteverify, testEnv, withEnv } from './helpers'

beforeEach(resetData)

const BOB = 'bob@example.com'
// The limits count by the address in this header, which the test env may not name
const PROXIED = withEnv({ TRUSTED_PROXY_HEADER: 'CF-Connecting-IP' })
const CAPTCHA = withEnv({
  TRUSTED_PROXY_HEADER: 'CF-Connecting-IP',
  TURNSTILE_SECRET: 'secret',
  TURNSTILE_SITE_KEY: 'site',
})

type Me = { id: string; handle: string }
type Contribution = { id: string; guestName: string; title: string; allowPublic: boolean }
type Recipe = { id: string; title: string; status: string; guestName: string | null }

const submission = (overrides: Record<string, unknown> = {}) => ({
  guestName: ' Anna ',
  title: 'Gran’s soup',
  ingredients: [{ label: '', items: ['carrot', ' ', 'onion'] }],
  instructions: ['chop', 'simmer'],
  ...overrides,
})

async function openForm(email = BOB) {
  const me = (await (await asUser(email, '/api/me')).json()) as Me
  const response = await asUser(email, '/api/config', {
    method: 'PATCH',
    json: { features: { contributions: true } },
  })
  expect(response.status).toBe(200)
  return me
}

const submit = (
  handle: string,
  json: unknown,
  options: { ip?: string; env?: typeof CAPTCHA } = {}
) =>
  call(`/api/users/${handle}/contributions`, {
    method: 'POST',
    json,
    env: options.env ?? PROXIED,
    headers: { 'CF-Connecting-IP': options.ip ?? '203.0.113.1' },
  })

describe('submitting a contribution', () => {
  it('stores a guest recipe for the user without publishing it', async () => {
    const bob = await openForm()
    const response = await submit(bob.handle, submission())
    expect(response.status).toBe(201)

    const inbox = (await (await asUser(BOB, '/api/contributions')).json()) as Contribution[]
    expect(inbox).toHaveLength(1)
    expect(inbox[0]).toMatchObject({ guestName: 'Anna', title: 'Gran’s soup', allowPublic: false })
    const count = (await (await asUser(BOB, '/api/contributions/count')).json()) as {
      count: number
    }
    expect(count.count).toBe(1)

    const recipes = (await (await asUser(BOB, '/api/recipes')).json()) as Recipe[]
    expect(recipes).toEqual([])
    const exported = (await (await asUser(BOB, '/api/export')).json()) as { recipes: unknown[] }
    expect(exported.recipes).toEqual([])
  })

  it('reads a submission stored with keepPrivate as its opposite', async () => {
    const bob = await openForm()
    const store = (id: string, data: Record<string, unknown>) =>
      testEnv.DB.prepare(
        'INSERT INTO contributions (id, owner_id, guest_name, data, created_at) VALUES (?, ?, ?, ?, ?)'
      )
        .bind(
          id,
          bob.id,
          'Anna',
          JSON.stringify({ title: id, ...data }),
          `2026-01-01T00:00:0${id}Z`
        )
        .run()
    await store('1', { keepPrivate: true })
    await store('2', { keepPrivate: false })

    const inbox = (await (await asUser(BOB, '/api/contributions')).json()) as Contribution[]
    expect(inbox.map(({ title, allowPublic }) => ({ title, allowPublic }))).toEqual([
      { title: '2', allowPublic: true },
      { title: '1', allowPublic: false },
    ])
    expect(inbox[0]).not.toHaveProperty('keepPrivate')
  })

  it('is closed until the user turns it on', async () => {
    const bob = (await (await asUser(BOB, '/api/me')).json()) as Me
    expect((await submit(bob.handle, submission())).status).toBe(403)
    const profile = await call(`/api/users/${bob.handle}`)
    expect(await profile.json()).toMatchObject({ acceptsContributions: false })
  })

  it('answers 404 for a user that does not exist', async () => {
    expect((await submit('nobody', submission())).status).toBe(404)
  })

  it('rejects a filled honeypot', async () => {
    const bob = await openForm()
    expect((await submit(bob.handle, submission({ website: 'http://spam' }))).status).toBe(400)
  })

  it('rejects a missing name or title', async () => {
    const bob = await openForm()
    expect((await submit(bob.handle, submission({ guestName: ' ' }))).status).toBe(400)
    expect((await submit(bob.handle, submission({ title: '' }))).status).toBe(400)
  })

  it('rejects an oversized payload', async () => {
    const bob = await openForm()
    const big = submission({ instructions: Array.from({ length: 20 }, () => 'x'.repeat(1500)) })
    expect((await submit(bob.handle, big)).status).toBe(413)
  })

  it('rejects too many steps', async () => {
    const bob = await openForm()
    const steps = Array.from({ length: 51 }, () => 'x')
    expect((await submit(bob.handle, submission({ instructions: steps }))).status).toBe(400)
  })

  it('limits submissions per address', async () => {
    const bob = await openForm()
    for (let i = 0; i < 5; i++) expect((await submit(bob.handle, submission())).status).toBe(201)
    const blocked = await submit(bob.handle, submission())
    expect(blocked.status).toBe(429)
    expect(blocked.headers.get('Retry-After')).toBeTruthy()
    expect((await submit(bob.handle, submission(), { ip: '203.0.113.9' })).status).toBe(201)
  })

  it('closes the form once the pending cap is reached', async () => {
    const bob = await openForm()
    for (let i = 0; i < 50; i++) {
      const response = await submit(bob.handle, submission(), { ip: `198.51.100.${i}` })
      expect(response.status).toBe(201)
    }
    const response = await submit(bob.handle, submission(), { ip: '198.51.100.200' })
    expect(response.status).toBe(409)
  })
})

describe('where nobody can sign in to review', () => {
  const NONE = withEnv({ AUTH_MODE: 'none', DEV_AUTH_BYPASS: 'true' })

  it('refuses to turn contributions on, and reports them off', async () => {
    const patch = await call('/api/config', {
      method: 'PATCH',
      json: { features: { contributions: true } },
      env: NONE,
    })
    expect(patch.status).toBe(400)
    const config = (await (await call('/api/config', { env: NONE })).json()) as {
      features: { contributions: boolean }
    }
    expect(config.features.contributions).toBe(false)
  })
})

describe('the captcha', () => {
  it('is skipped when no keys are set', async () => {
    const bob = await openForm()
    expect((await submit(bob.handle, submission())).status).toBe(201)
    expect(await (await call('/api/config')).json()).not.toHaveProperty('captchaSiteKey')
  })

  it('shows the site key to the frontend, never the secret', async () => {
    const config = await (await call('/api/config', { env: CAPTCHA })).text()
    expect(config).toContain('"captchaSiteKey":"site"')
    expect(config).not.toContain('secret')
  })

  it('accepts a token Cloudflare approves', async () => {
    const bob = await openForm()
    let seen: URLSearchParams | undefined
    siteverify.respond = (form) => {
      seen = form
      return Response.json({ success: true })
    }
    const response = await submit(bob.handle, submission({ captchaToken: 'good' }), {
      env: CAPTCHA,
    })
    expect(response.status).toBe(201)
    expect(seen?.get('secret')).toBe('secret')
    expect(seen?.get('response')).toBe('good')
    expect(seen?.get('remoteip')).toBe('203.0.113.1')
  })

  it('rejects a missing token', async () => {
    const bob = await openForm()
    expect((await submit(bob.handle, submission(), { env: CAPTCHA })).status).toBe(400)
  })

  it('rejects a token Cloudflare refuses', async () => {
    const bob = await openForm()
    siteverify.respond = () => Response.json({ success: false })
    const response = await submit(bob.handle, submission({ captchaToken: 'bad' }), {
      env: CAPTCHA,
    })
    expect(response.status).toBe(400)
  })

  it('fails closed when siteverify is unreachable', async () => {
    const bob = await openForm()
    siteverify.respond = () => {
      throw new TypeError('network down')
    }
    const response = await submit(bob.handle, submission({ captchaToken: 'good' }), {
      env: CAPTCHA,
    })
    expect(response.status).toBe(400)
  })
})

describe('the inbox', () => {
  beforeEach(() => {
    siteverify.respond = () => Response.json({ success: true })
  })

  it('needs a signed-in user', async () => {
    expect((await call('/api/contributions')).status).toBe(401)
    expect((await call('/api/contributions/count')).status).toBe(401)
    expect((await call('/api/contributions/x', { method: 'DELETE' })).status).toBe(401)
    const publish = await call('/api/contributions/x/publish', {
      method: 'POST',
      json: { status: 'ready_public' },
    })
    expect(publish.status).toBe(401)
  })

  it('publishes one recipe, credited to the guest, and empties the submission', async () => {
    const bob = await openForm()
    const { id } = (await (await submit(bob.handle, submission())).json()) as { id: string }

    const publish = () =>
      asUser(BOB, `/api/contributions/${id}/publish`, {
        method: 'POST',
        json: { status: 'ready_public' },
      })
    const response = await publish()
    expect(response.status).toBe(201)
    expect(await response.json()).toMatchObject({
      title: 'Gran’s soup',
      status: 'ready_public',
      guestName: 'Anna',
      ingredients: [{ label: '', items: ['carrot', 'onion'] }],
    })
    expect((await publish()).status).toBe(404)

    const recipes = (await (await asUser(BOB, '/api/recipes')).json()) as Recipe[]
    expect(recipes).toHaveLength(1)
    const count = (await (await asUser(BOB, '/api/contributions/count')).json()) as {
      count: number
    }
    expect(count.count).toBe(0)
  })

  it('rejects a status that is not a recipe status', async () => {
    const bob = await openForm()
    const { id } = (await (await submit(bob.handle, submission())).json()) as { id: string }
    const response = await asUser(BOB, `/api/contributions/${id}/publish`, {
      method: 'POST',
      json: { status: 'live' },
    })
    expect(response.status).toBe(400)
  })

  it('deletes a rejected submission', async () => {
    const bob = await openForm()
    const { id } = (await (await submit(bob.handle, submission())).json()) as { id: string }
    expect((await asUser(BOB, `/api/contributions/${id}`, { method: 'DELETE' })).status).toBe(200)
    expect((await asUser(BOB, `/api/contributions/${id}`, { method: 'DELETE' })).status).toBe(404)
  })
})
