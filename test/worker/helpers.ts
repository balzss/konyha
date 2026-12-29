import { env } from 'cloudflare:workers'
import { SignJWT, exportJWK, generateKeyPair, type JWK } from 'jose'
import { vi } from 'vitest'
import app from '../../worker'
import type { Env } from '../../worker/env'

export const testEnv = env as unknown as Env

/**
 * The test env with some values changed. Bindings aren't enumerable on the Workers env, so a spread
 * would lose DB, and assigning onto an object that inherits from it writes through to the shared
 * env. Defining the values on the new object does neither.
 */
export function withEnv(overrides: Partial<Env>): Env {
  const defined = Object.fromEntries(
    Object.entries(overrides).map(([key, value]) => [key, { value, enumerable: true }])
  )
  return Object.create(testEnv, defined)
}

const ORIGIN = 'https://knyh.test'
const ISSUER = `https://${testEnv.TEAM_DOMAIN}`

const { publicKey, privateKey } = await generateKeyPair('RS256')
const publicJwk: JWK = {
  ...(await exportJWK(publicKey)),
  kid: 'test-key',
  alg: 'RS256',
  use: 'sig',
}

/** Answers Turnstile's siteverify. A test replaces it to accept, reject or fail the check. */
export const siteverify = {
  respond: (_form: URLSearchParams): Response | Promise<Response> =>
    Response.json({ success: true }),
}

// jose fetches the Access signing keys from the team domain. Serve ours instead.
const realFetch = globalThis.fetch
vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  if (url === `${ISSUER}/cdn-cgi/access/certs`) {
    return Promise.resolve(Response.json({ keys: [publicJwk] }))
  }
  if (url === 'https://challenges.cloudflare.com/turnstile/v0/siteverify') {
    return Promise.resolve(siteverify.respond(init?.body as URLSearchParams))
  }
  return realFetch(input, init)
})

export async function makeToken(
  overrides: { audience?: string; issuer?: string; expiresIn?: string; email?: string } = {}
): Promise<string> {
  return new SignJWT({ email: overrides.email ?? 'owner@example.com' })
    .setProtectedHeader({ alg: 'RS256', kid: 'test-key' })
    .setIssuer(overrides.issuer ?? ISSUER)
    .setAudience(overrides.audience ?? testEnv.POLICY_AUD)
    .setIssuedAt()
    .setExpirationTime(overrides.expiresIn ?? '1h')
    .sign(privateKey)
}

type CallOptions = {
  method?: string
  json?: unknown
  token?: string | null
  headers?: Record<string, string>
  /** The env to run the Worker with. Defaults to the test env. */
  env?: Env
}

/** Calls the Worker the way the browser does. Pass a token to act as the signed-in editor. */
export function call(
  path: string,
  { method = 'GET', json, token, headers = {}, env: callEnv = testEnv }: CallOptions = {}
) {
  const requestHeaders: Record<string, string> = { ...headers }
  if (json !== undefined) requestHeaders['Content-Type'] = 'application/json'
  if (token) requestHeaders.Cookie = `CF_Authorization=${token}`
  return app.request(
    `${ORIGIN}${path}`,
    {
      method,
      headers: requestHeaders,
      body: json !== undefined ? JSON.stringify(json) : undefined,
    },
    callEnv
  )
}

/** Calls as the admin, `owner@example.com`, which the test env names as ADMIN_IDENTITY. */
export async function asEditor(path: string, options: Omit<CallOptions, 'token'> = {}) {
  return call(path, { ...options, token: await makeToken() })
}

/** Calls as the signed-in user with this email. A first call creates the user. */
export async function asUser(
  email: string,
  path: string,
  options: Omit<CallOptions, 'token'> = {}
) {
  return call(path, { ...options, token: await makeToken({ email }) })
}

/** Empties every table, for suites that need to start from no users and no data. */
export async function resetData() {
  const tables = [
    'rate_limits',
    'auth_tokens',
    'contributions',
    'sessions',
    'recipe_tags',
    'recipes',
    'tags',
    'ideas',
    'knowledge_entries',
    'shopping_list',
    'users',
    'config',
  ]
  await testEnv.DB.batch(tables.map((table) => testEnv.DB.prepare(`DELETE FROM ${table}`)))
}
