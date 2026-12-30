import { beforeEach, describe, expect, it } from 'vitest'
import { call, resetData, withEnv } from './helpers'

const fixed = withEnv({
  AUTH_MODE: 'none',
  ADMIN_IDENTITY: 'Me@Local.test',
  FIXED_IDENTITY: 'Me@Local.test',
})

describe('a fixed identity', () => {
  beforeEach(resetData)

  it('signs every request in as the admin, without credentials', async () => {
    const response = await call('/api/session', { env: fixed })
    expect(await response.json()).toMatchObject({
      editor: true,
      authMode: 'none',
      user: { identity: 'me@local.test', isAdmin: true },
    })
  })

  it('owns what it creates and keeps one user across requests', async () => {
    const created = await call('/api/recipes', {
      method: 'POST',
      json: [{ title: 'Pho', ingredients: [], instructions: [], status: 'ready_private' }],
      env: fixed,
    })
    expect(created.status).toBe(201)
    const first = (await (await call('/api/me', { env: fixed })).json()) as { id: string }
    const second = (await (await call('/api/me', { env: fixed })).json()) as { id: string }
    expect(second.id).toBe(first.id)
    const list = (await (await call('/api/recipes', { env: fixed })).json()) as { title: string }[]
    expect(list.map((recipe) => recipe.title)).toEqual(['Pho'])
  })

  it('leaves a request without the setting a visitor', async () => {
    const visitor = withEnv({ AUTH_MODE: 'none', ADMIN_IDENTITY: 'me@local.test' })
    expect(await (await call('/api/session', { env: visitor })).json()).toMatchObject({
      editor: false,
      user: null,
    })
    expect((await call('/api/shopping-list', { env: visitor })).status).toBe(401)
  })
})
