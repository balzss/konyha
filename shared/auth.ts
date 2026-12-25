export const AUTH_MODES = ['none', 'cloudflare-access', 'trusted-header', 'local'] as const
export type AuthMode = (typeof AUTH_MODES)[number]

export const MIN_PASSWORD_LENGTH = 10
export const MAX_PASSWORD_LENGTH = 200
