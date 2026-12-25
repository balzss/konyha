import { beforeEach, describe, expect, it } from 'vitest'
import app from '../../worker'
import type { Env } from '../../worker/env'
import { makeToken, resetData, testEnv } from './helpers'

// Bindings aren't enumerable on the Workers env, so a spread would lose DB. Inherit from it instead.
const withEnv = (overrides: Partial<Env>): Env => Object.assign(Object.create(testEnv), overrides)

const proxied = withEnv({ AUTH_MODE: 'trusted-header' })

function callProxied(
  path: string,
  {
    headers = {},
    method = 'GET',
    json,
    env = proxied,
  }: {
    headers?: Record<string, string>
    method?: string
    json?: unknown
    env?: Env
  } = {}
) {
  const requestHeaders = { ...headers }
  if (json !== undefined) requestHeaders['Content-Type'] = 'application/json'
  return app.request(
    `https://knyh.test${path}`,
    {
      method,
      headers: requestHeaders,
      body: json !== undefined ? JSON.stringify(json) : undefined,
    },
    env
  )
}

describe('trusted-header mode', () => {
  beforeEach(resetData)

  it('treats a request without the header as a visitor', async () => {
    const response = await callProxied('/api/session')
    expect(await response.json()).toMatchObject({
      editor: false,
      user: null,
      authMode: 'trusted-header',
    })
    expect((await callProxied('/api/shopping-list')).status).toBe(401)
  })

  it('ignores a blank header', async () => {
    const response = await callProxied('/api/session', { headers: { 'Remote-User': '  ' } })
    expect(await response.json()).toMatchObject({ editor: false })
  })

  it('creates a user on first sign-in and reuses it after', async () => {
    const headers = { 'Remote-User': 'Cara@Example.com' }
    const first = (await (await callProxied('/api/me', { headers })).json()) as { id: string }
    const second = (await (await callProxied('/api/me', { headers })).json()) as { id: string }
    expect(first).toMatchObject({ identity: 'cara@example.com', isAdmin: false })
    expect(second.id).toBe(first.id)
  })

  it('makes the admin identity the admin', async () => {
    const response = await callProxied('/api/me', {
      headers: { 'Remote-User': 'owner@example.com' },
    })
    expect(await response.json()).toMatchObject({ isAdmin: true })
  })

  it('reads the header named in TRUSTED_HEADER and no other', async () => {
    const env = withEnv({ AUTH_MODE: 'trusted-header', TRUSTED_HEADER: 'X-Authentik-Email' })
    const wrong = await callProxied('/api/me', { env, headers: { 'Remote-User': 'a@example.com' } })
    expect(await wrong.json()).toBeNull()
    const right = await callProxied('/api/me', {
      env,
      headers: { 'X-Authentik-Email': 'a@example.com' },
    })
    expect(await right.json()).toMatchObject({ identity: 'a@example.com' })
  })

  it('does not accept an Access token', async () => {
    const token = await makeToken()
    const response = await callProxied('/api/me', {
      headers: { Cookie: `CF_Authorization=${token}` },
    })
    expect(await response.json()).toBeNull()
  })

  it('still refuses writes from another site', async () => {
    const response = await callProxied('/api/tags', {
      method: 'POST',
      json: { displayName: 'cross-site' },
      headers: { 'Remote-User': 'owner@example.com', Origin: 'https://evil.example' },
    })
    expect(response.status).toBe(403)
  })
})
