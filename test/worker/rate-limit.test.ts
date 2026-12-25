import { beforeEach, describe, expect, it } from 'vitest'
import { clientIp } from '../../worker/client-ip'
import { rateLimit } from '../../worker/db'
import type { Env } from '../../worker/env'
import { resetData, testEnv } from './helpers'

const at = 1_000_000

describe('rateLimit', () => {
  beforeEach(resetData)

  it('allows hits up to the limit, then blocks until the window ends', async () => {
    for (let hit = 0; hit < 3; hit++) {
      expect((await rateLimit(testEnv.DB, 'login:a', 3, 60, at + hit)).allowed).toBe(true)
    }
    const blocked = await rateLimit(testEnv.DB, 'login:a', 3, 60, at + 3)
    expect(blocked).toEqual({ allowed: false, retryAfter: 57 })
  })

  it('keeps counting blocked hits, so a client that keeps trying stays blocked', async () => {
    for (let hit = 0; hit < 6; hit++) await rateLimit(testEnv.DB, 'login:b', 3, 60, at)
    expect((await rateLimit(testEnv.DB, 'login:b', 3, 60, at + 59)).allowed).toBe(false)
    expect((await rateLimit(testEnv.DB, 'login:b', 3, 60, at + 60)).allowed).toBe(true)
  })

  it('counts each key on its own', async () => {
    await rateLimit(testEnv.DB, 'login:c', 1, 60, at)
    expect((await rateLimit(testEnv.DB, 'login:c', 1, 60, at)).allowed).toBe(false)
    expect((await rateLimit(testEnv.DB, 'login:d', 1, 60, at)).allowed).toBe(true)
  })

  it('deletes expired counters on write', async () => {
    await rateLimit(testEnv.DB, 'old', 1, 10, at)
    await rateLimit(testEnv.DB, 'new', 1, 10, at + 100)
    const rows = await testEnv.DB.prepare('SELECT key FROM rate_limits').all<{ key: string }>()
    expect(rows.results.map((row) => row.key)).toEqual(['new'])
  })
})

describe('clientIp', () => {
  const request = (headers: Record<string, string> = {}) =>
    new Request('https://knyh.test/', { headers })
  const envWith = (overrides: Partial<Env>): Env => Object.assign(Object.create(testEnv), overrides)

  it('uses the socket address the server saw', () => {
    expect(clientIp(envWith({ TRUSTED_PROXY_HEADER: '', CLIENT_IP: '10.0.0.5' }), request())).toBe(
      '10.0.0.5'
    )
  })

  it('ignores the proxy header unless one is named', () => {
    const env = envWith({ TRUSTED_PROXY_HEADER: '', CLIENT_IP: '10.0.0.5' })
    expect(clientIp(env, request({ 'X-Forwarded-For': '1.2.3.4' }))).toBe('10.0.0.5')
  })

  it('reads the named header, and the first entry of a list', () => {
    const env = envWith({ TRUSTED_PROXY_HEADER: 'X-Forwarded-For', CLIENT_IP: '10.0.0.5' })
    expect(clientIp(env, request({ 'X-Forwarded-For': '1.2.3.4, 10.0.0.1' }))).toBe('1.2.3.4')
  })

  it('falls back to the socket address when the named header is missing', () => {
    const env = envWith({ TRUSTED_PROXY_HEADER: 'CF-Connecting-IP', CLIENT_IP: '10.0.0.5' })
    expect(clientIp(env, request())).toBe('10.0.0.5')
  })

  it('shares one bucket when nothing says where the request came from', () => {
    expect(clientIp(envWith({ TRUSTED_PROXY_HEADER: '', CLIENT_IP: undefined }), request())).toBe(
      'unknown'
    )
  })
})
