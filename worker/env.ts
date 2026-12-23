import type { Db } from './db/types'

/**
 * The built frontend files. Cloudflare's ASSETS binding satisfies it as is and ignores the host,
 * so callers build URLs with `assetUrl`.
 */
export type Assets = { fetch(url: URL): Promise<Response> }

export const assetUrl = (path: string) => new URL(path, 'https://assets.invalid')

export type Env = {
  DB: Db
  ASSETS: Assets
  /** Cloudflare Access team domain, e.g. myteam.cloudflareaccess.com */
  TEAM_DOMAIN: string
  /** Audience (AUD) tag of the Access application */
  POLICY_AUD: string
  /**
   * The identity (the Access email) of the instance admin. Their first sign-in claims the rows that
   * existed before users did, and only they change instance-wide settings.
   */
  ADMIN_IDENTITY?: string
  /** Local development only. Set in .dev.vars, never in wrangler.jsonc. */
  DEV_AUTH_BYPASS?: string
}
