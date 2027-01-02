import { AUTH_MODES, type AuthMode } from '../shared/auth'

export type { AuthMode }

export type ServerConfig = {
  port: number
  host: string
  dbPath: string
  assetsDir: string
  authMode: AuthMode
  teamDomain: string
  policyAud: string
  /** `trusted-header` mode: the request header that carries the identity. */
  trustedHeader: string
  /** The header a reverse proxy sets to the client's address. Empty means use the socket address. */
  trustedProxyHeader: string
  /** Cloudflare Turnstile keys for the contribute form. Both empty means no captcha. */
  turnstileSecret: string
  turnstileSiteKey: string
  /** The email of the instance admin. Empty means there is none. */
  adminIdentity: string
  /** The origin visitors use, such as https://recipes.example.com. Unset means the request's own. */
  publicOrigin: string | undefined
}

type Vars = Record<string, string | undefined>

/**
 * Reads the server settings from environment variables. `DEV_AUTH_BYPASS` is deliberately not
 * read: it makes every visitor an editor, so a server must never pick it up from its environment.
 */
export function loadConfig(env: Vars): ServerConfig {
  const mode = (env.AUTH_MODE || 'none') as AuthMode
  if (!(AUTH_MODES as readonly string[]).includes(mode)) {
    throw new Error(`AUTH_MODE must be one of ${AUTH_MODES.join(', ')}, got "${mode}"`)
  }
  const teamDomain = env.TEAM_DOMAIN ?? ''
  const policyAud = env.POLICY_AUD ?? ''
  if (mode === 'cloudflare-access' && (!teamDomain || !policyAud)) {
    throw new Error('AUTH_MODE=cloudflare-access needs TEAM_DOMAIN and POLICY_AUD')
  }
  const adminIdentity = (env.ADMIN_IDENTITY ?? '').trim().toLowerCase()
  if (mode === 'builtin' && !/^[^\s@]+@[^\s@]+$/.test(adminIdentity)) {
    throw new Error("AUTH_MODE=builtin needs ADMIN_IDENTITY set to the admin's email")
  }
  const turnstileSecret = env.TURNSTILE_SECRET ?? ''
  const turnstileSiteKey = env.TURNSTILE_SITE_KEY ?? ''
  if (Boolean(turnstileSecret) !== Boolean(turnstileSiteKey)) {
    throw new Error('TURNSTILE_SECRET and TURNSTILE_SITE_KEY must be set together')
  }
  const port = Number(env.PORT || 8080)
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`PORT must be a number from 0 to 65535, got "${env.PORT}"`)
  }
  let publicOrigin: string | undefined
  if (env.PUBLIC_URL) {
    let url: URL
    try {
      url = new URL(env.PUBLIC_URL)
    } catch {
      throw new Error(
        `PUBLIC_URL must be a URL such as https://recipes.example.com, got "${env.PUBLIC_URL}"`
      )
    }
    if (
      (url.protocol !== 'http:' && url.protocol !== 'https:') ||
      url.pathname !== '/' ||
      url.search ||
      url.hash
    ) {
      throw new Error('PUBLIC_URL must be an http or https origin without a path')
    }
    publicOrigin = url.origin
  }
  return {
    port,
    host: env.HOST || '127.0.0.1',
    dbPath: env.DB_PATH || './data/konyha.db',
    assetsDir: env.ASSETS_DIR || 'dist/client',
    authMode: mode,
    // Empty values make Access fail closed, which is what every mode but `cloudflare-access` wants.
    teamDomain: mode === 'cloudflare-access' ? teamDomain : '',
    policyAud: mode === 'cloudflare-access' ? policyAud : '',
    trustedHeader: env.TRUSTED_HEADER || 'Remote-User',
    trustedProxyHeader: env.TRUSTED_PROXY_HEADER ?? '',
    turnstileSecret,
    turnstileSiteKey,
    adminIdentity,
    publicOrigin,
  }
}
