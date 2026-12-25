import { describe, expect, it } from 'vitest'
import { MIN_PASSWORD_LENGTH } from '@shared/auth'
import { newPasswordProblem } from '../NewPasswordFields'

describe('newPasswordProblem', () => {
  const long = 'a'.repeat(MIN_PASSWORD_LENGTH)

  it('asks for the minimum length first', () => {
    expect(newPasswordProblem(long.slice(1), long.slice(1))).toBe('passwordTooShort')
  })

  it('asks for the two to match', () => {
    expect(newPasswordProblem(long, `${long}x`)).toBe('passwordMismatch')
  })

  it('has no complaint about a long enough password typed twice', () => {
    expect(newPasswordProblem(long, long)).toBeNull()
  })
})
