import type { Env } from './env'

/**
 * The address the request came from, for rate limits. Behind a reverse proxy the socket address
 * is the proxy's, so `TRUSTED_PROXY_HEADER` names the header that carries the client's (the first
 * entry when it lists several). Without one, it's the socket address the Node server saw.
 * `CLIENT_IP` is set only by that server, never from a request, so a client can't choose it.
 */
export function clientIp(env: Env, req: Request): string {
  const header = env.TRUSTED_PROXY_HEADER
  const forwarded = header ? req.headers.get(header)?.split(',')[0].trim() : ''
  return forwarded || env.CLIENT_IP || 'unknown'
}
