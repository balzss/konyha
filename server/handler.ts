import type { Hono } from 'hono'
import type { Assets, Env } from '../worker/env'

// The paths the app answers. They match `run_worker_first` in wrangler.jsonc, where everything
// else is a static file.
const APP_PREFIXES = ['/api/', '/auth/', '/r/']

function cacheControl(path: string) {
  if (path.startsWith('/assets/')) return 'public, max-age=31536000, immutable'
  // The service worker and the shell must be re-checked so a new deploy reaches installed apps.
  if (path === '/index.html' || path === '/sw.js' || path === '/manifest.webmanifest')
    return 'no-cache'
  if (path.startsWith('/workbox-')) return 'no-cache'
  return 'public, max-age=86400'
}

export function createHandler({
  app,
  env,
  assets,
}: {
  app: Hono<{ Bindings: Env }>
  env: Env
  assets: Assets
}) {
  return async (request: Request): Promise<Response> => {
    const url = new URL(request.url)
    if (APP_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) {
      return app.fetch(request, env)
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } })
    }

    let path = url.pathname
    let file = await assets.fetch(new URL(path, url))
    // A path without an extension is a client-side route, so it gets the app shell. A missing
    // file with an extension is a real 404.
    if (file.status === 404 && !/\.[^/]+$/.test(path)) {
      path = '/index.html'
      file = await assets.fetch(new URL(path, url))
    }
    if (!file.ok) return new Response('Not found', { status: 404 })

    const headers = new Headers(file.headers)
    headers.set('Cache-Control', cacheControl(path === '/' ? '/index.html' : path))
    return new Response(request.method === 'HEAD' ? null : file.body, { headers })
  }
}
