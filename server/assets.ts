import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import type { Assets } from '../worker/env'

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
}

/** Serves the built frontend from a directory. Only the URL's path is used, like the ASSETS binding. */
export function fileAssets(root: string): Assets {
  const base = resolve(root)
  return {
    async fetch(url) {
      let path: string
      try {
        path = decodeURIComponent(url.pathname)
      } catch {
        return new Response('Not found', { status: 404 })
      }
      const file = resolve(base, '.' + (path.endsWith('/') ? path + 'index.html' : path))
      if (file !== base && !file.startsWith(base + sep)) {
        return new Response('Not found', { status: 404 })
      }
      try {
        const body = await readFile(file)
        const type = CONTENT_TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream'
        return new Response(body, { headers: { 'Content-Type': type } })
      } catch {
        return new Response('Not found', { status: 404 })
      }
    },
  }
}
