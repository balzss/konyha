/** Handles name a user's page (/u/<handle>), so they can't collide with the app's own routes. */
export const RESERVED_HANDLES = ['api', 'u', 'r', 'login', 'signup', 'settings', 'admin', 'auth']

export const HANDLE_MIN_LENGTH = 3
export const HANDLE_MAX_LENGTH = 30

const HANDLE_PATTERN = /^[a-z0-9-]+$/

/** Lowercase letters, digits and hyphens, 3 to 30 characters, and not a reserved word. */
export function isValidHandle(handle: string): boolean {
  return (
    handle.length >= HANDLE_MIN_LENGTH &&
    handle.length <= HANDLE_MAX_LENGTH &&
    HANDLE_PATTERN.test(handle) &&
    !RESERVED_HANDLES.includes(handle)
  )
}

/** A short, unguessable handle for a new user who hasn't picked one. */
export function randomHandle(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789'
  const bytes = crypto.getRandomValues(new Uint8Array(10))
  return Array.from(bytes, (byte) => chars[byte % chars.length]).join('')
}
