export type AuthMode = 'none' | 'cloudflare-access'

export type ServerConfig = {
  port: number
  host: string
  dbPath: string
  assetsDir: string
  authMode: AuthMode
  teamDomain: string
  policyAud: string
}

type Vars = Record<string, string | undefined>

/**
 * Reads the server settings from environment variables. `DEV_AUTH_BYPASS` is deliberately not
 * read: it makes every visitor an editor, so a server must never pick it up from its environment.
 */
export function loadConfig(env: Vars): ServerConfig {
  const mode = env.AUTH_MODE || 'none'
  if (mode !== 'none' && mode !== 'cloudflare-access') {
    throw new Error(`AUTH_MODE must be "none" or "cloudflare-access", got "${mode}"`)
  }
  const teamDomain = env.TEAM_DOMAIN ?? ''
  const policyAud = env.POLICY_AUD ?? ''
  if (mode === 'cloudflare-access' && (!teamDomain || !policyAud)) {
    throw new Error('AUTH_MODE=cloudflare-access needs TEAM_DOMAIN and POLICY_AUD')
  }
  const port = Number(env.PORT || 8080)
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`PORT must be a number from 0 to 65535, got "${env.PORT}"`)
  }
  return {
    port,
    host: env.HOST || '127.0.0.1',
    dbPath: env.DB_PATH || './data/konyha.db',
    assetsDir: env.ASSETS_DIR || 'dist/client',
    authMode: mode,
    // Empty values make `isEditor` fail closed, which is what `none` means.
    teamDomain: mode === 'none' ? '' : teamDomain,
    policyAud: mode === 'none' ? '' : policyAud,
  }
}
