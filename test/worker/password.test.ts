import { describe, expect, it } from 'vitest'
import { hashPassword, verifyPassword } from '../../worker/password'
import { hashToken, newToken } from '../../worker/tokens'

describe('passwords', () => {
  it('verify against their own hash only', async () => {
    const stored = await hashPassword('correct horse battery')
    expect(await verifyPassword('correct horse battery', stored)).toBe(true)
    expect(await verifyPassword('correct horse batter', stored)).toBe(false)
  })

  it('get a new salt each time', async () => {
    const [a, b] = await Promise.all([hashPassword('same password'), hashPassword('same password')])
    expect(a).not.toBe(b)
    expect(a).toMatch(/^pbkdf2-sha256\$100000\$/)
  })

  it('never match a stored value in another shape', async () => {
    for (const stored of [
      '',
      'plain',
      'md5$1$a$b',
      'pbkdf2-sha256$0$a$b',
      'pbkdf2-sha256$x$a$b',
      'pbkdf2-sha256$1$$',
    ]) {
      expect(await verifyPassword('anything', stored)).toBe(false)
    }
  })
})

describe('tokens', () => {
  it('are long, random and URL safe', () => {
    const a = newToken()
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(newToken()).not.toBe(a)
  })

  it('hash the same way every time, and not to themselves', async () => {
    const token = newToken()
    expect(await hashToken(token)).toBe(await hashToken(token))
    expect(await hashToken(token)).toMatch(/^[0-9a-f]{64}$/)
  })
})
