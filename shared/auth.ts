export const AUTH_MODES = ['none', 'cloudflare-access', 'trusted-header', 'builtin'] as const
export type AuthMode = (typeof AUTH_MODES)[number]

export const MIN_PASSWORD_LENGTH = 8
export const MAX_PASSWORD_LENGTH = 200
