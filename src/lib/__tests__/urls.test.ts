import { describe, expect, it } from 'vitest'
import { getContributeUrl, getUserUrl, ownerQuery } from '../urls'

describe('getUserUrl', () => {
  it('points at the user page, or the front door without a handle', () => {
    expect(getUserUrl('bob')).toBe('/u/bob')
    expect(getUserUrl(null)).toBe('/')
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
