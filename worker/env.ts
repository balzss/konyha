import type { AuthMode } from '../shared/auth'
import type { Db } from './db/types'

/**
 * The built frontend files. Cloudflare's ASSETS binding satisfies it as is and ignores the host,
 * so callers build URLs with `assetUrl`.
 */
export type Assets = { fetch(url: URL): Promise<Response> }

export const assetUrl = (path: string) => new URL(path, 'https://assets.invalid')

export type { AuthMode }

export type Env = {
  DB: Db
  ASSETS: Assets
  /** How visitors sign in. Unset means `cloudflare-access`, which is what the Worker deploy uses. */
  AUTH_MODE?: AuthMode
  /** `trusted-header` mode: the request header the proxy sets to the signed-in identity. */
  TRUSTED_HEADER?: string
  /** The header a reverse proxy sets to the client's address, such as CF-Connecting-IP. */
  TRUSTED_PROXY_HEADER?: string
  /** The socket address of the request. Set per request by the Node server, never by a client. */
  CLIENT_IP?: string
  /** Cloudflare Access team domain, e.g. myteam.cloudflareaccess.com */
  TEAM_DOMAIN: string
  /** Audience (AUD) tag of the Access application */
  POLICY_AUD: string
  /**
   * The identity (the Access email) of the instance admin. Their first sign-in claims the rows that
   * existed before users did, and only they change instance-wide settings.
   */
  ADMIN_IDENTITY?: string
  /** Cloudflare Turnstile secret key. With `TURNSTILE_SITE_KEY` it turns on the captcha on the contribute form. */
  TURNSTILE_SECRET?: string
  /** Cloudflare Turnstile site key, public. The frontend reads it from `/api/config`. */
  TURNSTILE_SITE_KEY?: string
  /**
   * Every request acts as the admin with this identity, with no credentials. Only the in-browser
   * build sets it, where the one person at the keyboard owns the data. No server or Worker config
   * reads it from a setting, and it should stay that way.
   */
  FIXED_IDENTITY?: string
  /** Local development only. Set in .dev.vars, never in wrangler.jsonc. */
  DEV_AUTH_BYPASS?: string
}
