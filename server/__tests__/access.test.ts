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
  const assets = { fetch: async () => new Response('Not found', { status: 404 }) }
  const env: Env = { DB: sqliteDb(database), ASSETS: assets, TEAM_DOMAIN, POLICY_AUD }
  handler = createHandler({ app, env, assets })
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
    expect(await response.json()).toEqual({ editor: false })
  })

  it('lets a signed-in owner edit', async () => {
    const token = await sign(POLICY_AUD)
    expect(await (await as(token, '/api/session')).json()).toEqual({ editor: true })
    const created = await as(token, '/api/tags', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ displayName: 'soup' }),
    })
    expect(created.status).toBe(201)
  })

  it('keeps a token for another application read-only', async () => {
    const token = await sign('someone-elses-audience')
    expect(await (await as(token, '/api/session')).json()).toEqual({ editor: false })
  })
})
