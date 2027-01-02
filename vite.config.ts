import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { cloudflare } from '@cloudflare/vite-plugin'
import { VitePWA } from 'vite-plugin-pwa'

const { version } = JSON.parse(readFileSync('./package.json', 'utf8')) as { version: string }

// Shown in the sidebar footer popover, and busts the cached queries when the build changes.
function gitSha() {
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim()
  } catch {
    return 'dev'
  }
}

// The client build has no server: the app runs on a database in the browser (src/lib/local-backend.ts).
const client = process.env.VITE_MODE === 'client'

export default defineConfig({
  define: {
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
    __APP_VERSION__: JSON.stringify(version),
    __BUILD_SHA__: JSON.stringify(gitSha()),
  },
  plugins: [
    react(),
    // The Worker assumes a server. The client build has none, so it only gets the service worker.
    ...(client ? [] : [cloudflare()]),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['cooking-pot.png'],
      manifest: {
        name: 'Konyha Recipe Manager',
        short_name: 'Konyha',
        description: 'Create and manage your recipes with ease',
        // The client build is served from a subfolder (the demo lives under /demo/), so its paths are relative to the manifest
        id: client ? './' : '/',
        start_url: client ? './' : '/',
        scope: client ? './' : '/',
        display: 'standalone',
        background_color: '#101010',
        theme_color: '#101010',
        icons: [
          { src: 'cooking-pot-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'cooking-pot-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'cooking-pot-512-maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: client
        ? // The worker only controls its own folder, so it can't take over other apps on a shared origin
          { navigateFallback: 'index.html' }
        : {
            navigateFallback: '/index.html',
            // These must reach the network: the Worker serves them, and /auth/* sits behind Cloudflare Access.
            navigateFallbackDenylist: [/^\/api\//, /^\/auth\//, /^\/cdn-cgi\//],
            runtimeCaching: [
              {
                // Network first, so an edit is never hidden behind a cached response. The cache only helps offline.
                urlPattern: ({ url, request }) =>
                  request.method === 'GET' &&
                  ['/api/recipes', '/api/tags', '/api/config'].includes(url.pathname),
                handler: 'NetworkFirst',
                options: { cacheName: 'api-cache', networkTimeoutSeconds: 5 },
              },
            ],
          },
    }),
  ],
  server: {
    // In dev the Worker's ASSETS binding calls this server with the placeholder host from `assetUrl`
    allowedHosts: ['assets.invalid'],
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@shared': fileURLToPath(new URL('./shared', import.meta.url)),
    },
  },
})
