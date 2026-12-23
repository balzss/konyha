import type { Env } from '../../worker/env'

/**
 * Stands in for `cloudflare:workers` when the worker suites run on Node. `DB` is replaced before
 * each test by `setup.ts`. The auth values match the miniflare bindings in vitest.config.ts.
 */
export const env: Env = {
  DB: undefined as never,
  ASSETS: { fetch: async () => new Response('Not found', { status: 404 }) },
  TEAM_DOMAIN: 'test.cloudflareaccess.com',
  POLICY_AUD: 'test-audience',
  ADMIN_IDENTITY: 'owner@example.com',
  DEV_AUTH_BYPASS: 'false',
}
