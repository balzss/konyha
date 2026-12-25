import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import Database from 'better-sqlite3'
import { SignJWT, exportJWK, generateKeyPair, type JWK } from 'jose'
import { fileURLToPath } from 'node:url'
import app from '../../worker/index'
import type { Env } from '../../worker/env'
import { createHandler } from '../handler'
import { applyMigrations } from '../migrate'
import { sqliteDb } from '../sqlite'

const TEAM_DOMAIN = 'team.cloudflareaccess.com'
const POLICY_AUD = 'konyha-audience'
const origin = 'https://konyha.test'

const { publicKey, privateKey } = await generateKeyPair('RS256')
const publicJwk: JWK = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' }

const sign = (audience: string) =>
  new SignJWT({ email: 'owner@example.com' })
    .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .setIssuer(`https://${TEAM_DOMAIN}`)
    .setAudience(audience)
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(privateKey)

let handler: (request: Request) => Promise<Response>
let proxied: (request: Request) => Promise<Response>
let recipeId: string

beforeAll(() => {
  // jose fetches the Access signing keys from the team domain. Serve ours instead.
  const realFetch = globalThis.fetch
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    if (url === `https://${TEAM_DOMAIN}/cdn-cgi/access/certs`) {
      return Promise.resolve(Response.json({ keys: [publicJwk] }))
    }
    return realFetch(input, init)
  })
  const database = new Database(':memory:')
  database.pragma('foreign_keys = ON')
  applyMigrations(database, fileURLToPath(new URL('../../migrations', import.meta.url)))
  const shell =
    '<!doctype html><html><head><title>Konyha</title></head><body><div id="root"></div></body></html>'
  const assets = {
    fetch: async (url: URL) =>
      url.pathname === '/'
        ? new Response(shell, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
        : new Response('Not found', { status: 404 }),
  }
  const env: Env = {
    DB: sqliteDb(database),
    ASSETS: assets,
    TEAM_DOMAIN,
    POLICY_AUD,
    ADMIN_IDENTITY: 'owner@example.com',
  }
  handler = createHandler({ app, env, assets })
  proxied = createHandler({ app, env, assets, publicOrigin: 'https://konyha.test' })
})

afterAll(() => vi.restoreAllMocks())

const as = (token: string, path: string, init: RequestInit = {}) =>
  handler(
    new Request(origin + path, {
      ...init,
      headers: { ...init.headers, Cookie: `CF_Authorization=${token}` },
    })
  )

describe('cloudflare-access mode', () => {
  it('treats a visitor without a token as read-only', async () => {
    const response = await handler(new Request(`${origin}/api/session`))
    expect(await response.json()).toMatchObject({ editor: false, user: null })
  })

  it('lets a signed-in owner edit', async () => {
    const token = await sign(POLICY_AUD)
    expect(await (await as(token, '/api/session')).json()).toMatchObject({
      editor: true,
      user: { identity: 'owner@example.com', isAdmin: true },
    })
    const created = await as(token, '/api/tags', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ displayName: 'soup' }),
    })
    expect(created.status).toBe(201)
  })

  it('keeps a token for another application read-only', async () => {
    const token = await sign('someone-elses-audience')
    expect(await (await as(token, '/api/session')).json()).toMatchObject({
      editor: false,
      user: null,
    })
  })
})

describe('behind a proxy that ends TLS', () => {
  // The proxy talks plain HTTP to the server, while the browser sends an https origin.
  const write = (token: string, h: typeof handler) =>
    h(
      new Request('http://konyha.test/api/tags', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://konyha.test',
          Cookie: `CF_Authorization=${token}`,
        },
        body: JSON.stringify({ displayName: 'stew' }),
      })
    )

  it('rejects the write without PUBLIC_URL', async () => {
    expect((await write(await sign(POLICY_AUD), handler)).status).toBe(403)
  })

  it('accepts the write, with its body, once PUBLIC_URL is set', async () => {
    const response = await write(await sign(POLICY_AUD), proxied)
    expect(response.status).toBe(201)
    expect(await response.json()).toMatchObject({ displayName: 'stew' })
  })

  it('puts the public URL into the share tags', async () => {
    const token = await sign(POLICY_AUD)
    const created = await proxied(
      new Request('http://konyha.test/api/recipes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://konyha.test',
          Cookie: `CF_Authorization=${token}`,
        },
        body: JSON.stringify([
          { title: 'Stew', ingredients: [], instructions: [], status: 'ready_public' },
        ]),
      })
    )
    recipeId = ((await created.json()) as { id: string }[])[0].id
    const html = await (await proxied(new Request(`http://konyha.test/r/${recipeId}`))).text()
    expect(html).toContain(`content="https://konyha.test/r/${recipeId}"`)
    expect(html).toContain(`href="https://konyha.test/r/${recipeId}.md"`)
    expect(html).not.toContain('http://konyha.test')
  })
})
