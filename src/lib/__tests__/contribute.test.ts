import { describe, expect, it } from 'vitest'
import { contributeVisibility } from '../contribute'

const page = { handle: 'bob', isOwn: false, loading: false, acceptsContributions: true }

describe('contributeVisibility', () => {
  it('shows the link to a visitor or a signed-in non-owner of a page that takes contributions', () => {
    expect(contributeVisibility(page)).toBe('show')
  })

  it("hides it on the viewer's own page", () => {
    expect(contributeVisibility({ ...page, isOwn: true })).toBe('hide')
  })

  it('hides it when the switch is off, or the profile has not loaded', () => {
    expect(contributeVisibility({ ...page, acceptsContributions: false })).toBe('hide')
    expect(contributeVisibility({ ...page, acceptsContributions: undefined })).toBe('hide')
  })

  it('hides it with no page to send to', () => {
    expect(contributeVisibility({ ...page, handle: null })).toBe('hide')
  })

  it('holds its space while the session loads, but only on a page that takes contributions', () => {
    expect(contributeVisibility({ ...page, loading: true })).toBe('hold')
    expect(contributeVisibility({ ...page, loading: true, acceptsContributions: false })).toBe(
      'hide'
    )
  })
})
