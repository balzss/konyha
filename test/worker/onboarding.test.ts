import { beforeEach, describe, expect, it } from 'vitest'
import { asUser, call, resetData } from './helpers'

type Me = { onboardedAt: string | null }

const me = async (email: string) => (await (await asUser(email, '/api/me')).json()) as Me

describe('onboarding', () => {
  beforeEach(resetData)

  it('starts a new user not onboarded', async () => {
    expect((await me('ann@example.com')).onboardedAt).toBeNull()
  })

  it('marks the caller onboarded and keeps the first time on a repeat', async () => {
    await me('ann@example.com')
    const first = await asUser('ann@example.com', '/api/me/onboarded', { method: 'POST' })
    expect(first.status).toBe(200)
    const { onboardedAt } = (await first.json()) as Me
    expect(onboardedAt).not.toBeNull()

    const again = await asUser('ann@example.com', '/api/me/onboarded', { method: 'POST' })
    expect(((await again.json()) as Me).onboardedAt).toBe(onboardedAt)
  })

  it('only marks the caller', async () => {
    await me('ann@example.com')
    await me('bob@example.com')
    await asUser('ann@example.com', '/api/me/onboarded', { method: 'POST' })
    expect((await me('ann@example.com')).onboardedAt).not.toBeNull()
    expect((await me('bob@example.com')).onboardedAt).toBeNull()
  })

  it('needs a signed-in user', async () => {
    expect((await call('/api/me/onboarded', { method: 'POST' })).status).toBe(401)
  })
})
