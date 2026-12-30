import { afterEach, describe, expect, it, vi } from 'vitest'
import { getContributeUrl, getUserUrl, ownerQuery } from '../urls'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe('getUserUrl', () => {
  it('points at the user page, or the front door without a handle', () => {
    expect(getUserUrl('bob')).toBe('/u/bob')
    expect(getUserUrl(null)).toBe('/')
  })

  it('is the front door in the client build, which has one user', async () => {
    vi.stubEnv('VITE_MODE', 'client')
    vi.resetModules()
    const { getUserUrl: clientGetUserUrl } = await import('../urls')
    expect(clientGetUserUrl('bob')).toBe('/')
  })
})

describe('ownerQuery', () => {
  it('scopes a read to a handle, and leaves it to the server without one', () => {
    expect(ownerQuery('bob')).toBe('?owner=bob')
    expect(ownerQuery(null)).toBe('')
  })
})

describe('getContributeUrl', () => {
  it('points at the contribute form of the user', () => {
    expect(getContributeUrl('bob')).toBe('/u/bob/contribute')
  })
})
