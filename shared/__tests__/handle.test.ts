import { describe, expect, it } from 'vitest'
import { isValidHandle, randomHandle, RESERVED_HANDLES } from '../handle'

describe('isValidHandle', () => {
  it('accepts lowercase letters, digits and hyphens from 3 to 30 characters', () => {
    expect(isValidHandle('bob')).toBe(true)
    expect(isValidHandle('bob-cooks-2')).toBe(true)
    expect(isValidHandle('a'.repeat(30))).toBe(true)
  })

  it('rejects the wrong length, other characters and capitals', () => {
    expect(isValidHandle('ab')).toBe(false)
    expect(isValidHandle('a'.repeat(31))).toBe(false)
    expect(isValidHandle('has space')).toBe(false)
    expect(isValidHandle('under_score')).toBe(false)
    expect(isValidHandle('Bob')).toBe(false)
    expect(isValidHandle('bób')).toBe(false)
  })

  it('rejects words that name a route', () => {
    for (const word of RESERVED_HANDLES.filter((handle) => handle.length >= 3)) {
      expect(isValidHandle(word)).toBe(false)
    }
  })
})

describe('randomHandle', () => {
  it('is valid and differs between calls', () => {
    const handles = new Set(Array.from({ length: 20 }, randomHandle))
    expect(handles.size).toBe(20)
    for (const handle of handles) expect(isValidHandle(handle)).toBe(true)
  })

  it('is plain, so the page address reads /u/<handle> and not /u/u-<handle>', () => {
    expect(randomHandle()).toMatch(/^[a-z0-9]{10}$/)
  })
})
