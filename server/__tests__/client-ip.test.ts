import { Hono } from 'hono'
import { describe, expect, it } from 'vitest'
import type { Env } from '../../worker/env'
import { createHandler } from '../handler'

const assets = { fetch: async () => new Response('Not found', { status: 404 }) }
const env = { ASSETS: assets } as unknown as Env

// Answers with the address the worker would rate limit on.
const app = new Hono<{ Bindings: Env }>()
app.get('/api/ip', (c) => c.text(c.env.CLIENT_IP ?? 'none'))

describe('the client address', () => {
  const handler = createHandler({ app, env, assets })
  const socket = { incoming: { socket: { remoteAddress: '10.0.0.5' } } }

  it('is the socket address of the request', async () => {
    const response = await handler(new Request('https://k.test/api/ip'), socket)
    expect(await response.text()).toBe('10.0.0.5')
  })

  it('is missing when the server passes none', async () => {
    const response = await handler(new Request('https://k.test/api/ip'))
    expect(await response.text()).toBe('none')
  })

  it('does not come from a request header', async () => {
    const request = new Request('https://k.test/api/ip', { headers: { 'X-Client-Ip': '6.6.6.6' } })
    expect(await (await handler(request, socket)).text()).toBe('10.0.0.5')
  })
})
