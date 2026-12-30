import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin'

const alias = {
  '@': fileURLToPath(new URL('./src', import.meta.url)),
  '@shared': fileURLToPath(new URL('./shared', import.meta.url)),
}

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'unit',
          environment: 'node',
          globals: true,
          include: ['src/**/*.test.ts', 'shared/**/*.test.ts'],
        },
        resolve: { alias },
      },
      {
        test: {
          name: 'server',
          environment: 'node',
          include: ['server/**/__tests__/*.test.ts'],
        },
      },
      {
        // The same suites as `worker`, on the SQLite adapter instead of D1.
        resolve: {
          alias: {
            'cloudflare:workers': fileURLToPath(
              new URL('./test/node/cloudflare-workers.ts', import.meta.url)
            ),
          },
        },
        test: {
          name: 'worker-node',
          environment: 'node',
          include: ['test/worker/**/*.test.ts'],
          setupFiles: ['./test/node/setup.ts'],
        },
      },
      {
        // The same suites again, on the sql.js adapter the browser build uses.
        resolve: {
          alias: {
            '@shared': alias['@shared'],
            'cloudflare:workers': fileURLToPath(
              new URL('./test/node/cloudflare-workers.ts', import.meta.url)
            ),
          },
        },
        test: {
          name: 'worker-sqljs',
          environment: 'node',
          include: ['test/worker/**/*.test.ts'],
          setupFiles: ['./test/node/setup-sqljs.ts'],
        },
      },
      {
        plugins: [
          cloudflareTest(async () => ({
            wrangler: { configPath: './wrangler.jsonc' },
            miniflare: {
              bindings: {
                TEAM_DOMAIN: 'test.cloudflareaccess.com',
                POLICY_AUD: 'test-audience',
                ADMIN_IDENTITY: 'owner@example.com',
                // A local .dev.vars must never turn on the bypass inside tests
                DEV_AUTH_BYPASS: 'false',
                TEST_MIGRATIONS: await readD1Migrations('./migrations'),
              },
            },
          })),
        ],
        test: {
          name: 'worker',
          include: ['test/worker/**/*.test.ts'],
          setupFiles: ['./test/worker/setup.ts'],
        },
      },
    ],
  },
})
