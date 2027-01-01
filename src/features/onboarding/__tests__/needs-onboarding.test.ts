import { describe, expect, it } from 'vitest'
import { needsOnboarding } from '../needs-onboarding'

const fresh = { onboardedAt: null }
const done = { onboardedAt: '2026-01-01T00:00:00.000Z' }

describe('needsOnboarding', () => {
  it('is owed to a signed-in user who has not finished', () => {
    expect(needsOnboarding(fresh, '/u/ann', false)).toBe(true)
    expect(needsOnboarding(fresh, '/settings', false)).toBe(true)
  })

  it('is not owed to a user who finished or skipped it', () => {
    expect(needsOnboarding(done, '/', false)).toBe(false)
  })

  it('is not owed to a visitor', () => {
    expect(needsOnboarding(null, '/', false)).toBe(false)
  })

  it('leaves the setup page alone, so it does not redirect to itself', () => {
    expect(needsOnboarding(fresh, '/welcome', false)).toBe(false)
  })

  it('is never owed in the client build', () => {
    expect(needsOnboarding(fresh, '/', true)).toBe(false)
  })
})
