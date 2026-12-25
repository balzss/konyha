import { afterEach, describe, expect, it } from 'vitest'
import { forgetOwner, getRememberedOwner, rememberOwner } from '../remembered-owner'

afterEach(() => {
  const remembered = getRememberedOwner()
  if (remembered) forgetOwner(remembered)
})

describe('remembered owner', () => {
  it('is empty until a page is viewed, then holds the latest owner', () => {
    expect(getRememberedOwner()).toBeNull()
    rememberOwner('cara')
    expect(getRememberedOwner()).toBe('cara')
    rememberOwner('bob')
    expect(getRememberedOwner()).toBe('bob')
  })

  it('forgets only the owner it is told about', () => {
    rememberOwner('cara')
    forgetOwner('bob')
    expect(getRememberedOwner()).toBe('cara')
    forgetOwner('cara')
    expect(getRememberedOwner()).toBeNull()
  })
})
