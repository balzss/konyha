/**
 * Starts a local-accounts server on an empty database and prints the link that creates the admin
 * account, so signup and onboarding can be tried from the start as often as needed. A server from
 * an earlier run is stopped first. The data lives in the system temp folder, apart from your own.
 * Run with: npm run dev:signup (stop it with: npm run dev:signup -- stop)
 * Uses the build in dist/client, so run npm run build first after changing the frontend.
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const DIR = join(tmpdir(), 'konyha-dev-signup')
const PID_FILE = join(DIR, 'server.pid')
const LOG_FILE = join(DIR, 'server.log')
const PORT = process.env.PORT || '8099'
const ADMIN = process.env.ADMIN_IDENTITY || 'admin@example.com'

function stopPrevious() {
  try {
    process.kill(Number(readFileSync(PID_FILE, 'utf8')))
  } catch {
    /* nothing was running */
  }
}

if (process.argv[2] === 'stop') {
  stopPrevious()
  console.log('Stopped.')
  process.exit(0)
}

if (!existsSync('dist/client/index.html')) {
  console.error('There is no build yet. Run npm run build first.')
  process.exit(1)
}

stopPrevious()
rmSync(DIR, { recursive: true, force: true })
mkdirSync(DIR, { recursive: true })

const log = openSync(LOG_FILE, 'w')
const server = spawn(process.execPath, ['--import', 'tsx', 'server/index.ts'], {
  detached: true,
  stdio: ['ignore', log, log],
  env: {
    ...process.env,
    AUTH_MODE: 'local',
    ADMIN_IDENTITY: ADMIN,
    PORT,
    HOST: '127.0.0.1',
    DB_PATH: join(DIR, 'konyha.db'),
  },
})
server.unref()
writeFileSync(PID_FILE, String(server.pid))

const deadline = Date.now() + 20_000
while (Date.now() < deadline) {
  const link = readFileSync(LOG_FILE, 'utf8').match(/http\S+\/signup\/\S+/)?.[0]
  if (link) {
    console.log(`Sign up as ${ADMIN}:\n${link}\n\nLog: ${LOG_FILE}`)
    process.exit(0)
  }
  await new Promise((resolve) => setTimeout(resolve, 250))
}
console.error(`The server didn't print a signup link. See ${LOG_FILE}`)
process.exit(1)
