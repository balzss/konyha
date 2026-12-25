import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import Database from 'better-sqlite3'
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import app from '../../worker/index'
import type { Env } from '../../worker/env'
import { createRecipes } from '../../worker/db/recipes'
import { findOrCreateUser } from '../../worker/db/users'
import { fileAssets } from '../assets'
import { createHandler } from '../handler'
import { applyMigrations } from '../migrate'
import { sqliteDb } from '../sqlite'

const repo = (path: string) => fileURLToPath(new URL(`../../${path}`, import.meta.url))
const origin = 'https://konyha.test'

let root: string
let handler: (request: Request) => Promise<Response>
let recipeId: string

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'konyha-handler-'))
  mkdirSync(join(root, 'assets'))
  cpSync(repo('index.html'), join(root, 'index.html'))
  cpSync(repo('public/fonts'), join(root, 'fonts'), { recursive: true })
  cpSync(repo('public/cooking-pot-192.png'), join(root, 'cooking-pot-192.png'))
  writeFileSync(join(root, 'assets', 'app-abc123.js'), 'console.log(1)')
  writeFileSync(join(root, 'sw.js'), '')

  const database = new Database(':memory:')
  database.pragma('foreign_keys = ON')
  applyMigrations(database, repo('migrations'))
  const assets = fileAssets(root)
  const env: Env = { DB: sqliteDb(database), ASSETS: assets, TEAM_DOMAIN: '', POLICY_AUD: '' }
  const owner = await findOrCreateUser(env.DB, 'owner@example.com', true)
  const [recipe] = await createRecipes(env.DB, owner.id, [
    {
      title: 'Soup <b>',
      ingredients: [{ label: '', items: ['flour'] }],
      instructions: ['boil'],
      status: 'ready_public',
    },
  ])
  recipeId = recipe.id
  handler = createHandler({ app, env, assets })
})

afterAll(() => rmSync(root, { recursive: true, force: true }))

const get = (path: string, init?: RequestInit) => handler(new Request(origin + path, init))

describe('static files', () => {
  it('serves the app shell for a client-side route', async () => {
    const response = await get('/settings')
    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Type')).toContain('text/html')
    expect(await response.text()).toContain('<div id="root">')
    expect(response.headers.get('Cache-Control')).toBe('no-cache')
  })

  it('returns 404 for a missing file with an extension', async () => {
    expect((await get('/assets/missing.js')).status).toBe(404)
  })

  it('caches hashed assets for a year and the service worker not at all', async () => {
    expect((await get('/assets/app-abc123.js')).headers.get('Cache-Control')).toContain('immutable')
    expect((await get('/sw.js')).headers.get('Cache-Control')).toBe('no-cache')
    expect((await get('/fonts/noto-sans-latin-400-normal.woff')).headers.get('Cache-Control')).toBe(
      'public, max-age=86400'
    )
  })

  it('answers HEAD without a body and refuses other methods', async () => {
    const head = await get('/', { method: 'HEAD' })
    expect(head.status).toBe(200)
    expect(await head.text()).toBe('')
    expect((await get('/settings', { method: 'POST' })).status).toBe(405)
  })
})

describe('the app', () => {
  it('reports no editor and refuses writes', async () => {
    expect(await (await get('/api/session')).json()).toMatchObject({ editor: false, user: null })
    const write = await get('/api/recipes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    })
    expect(write.status).toBe(401)
  })

  it('does not fall back to the shell for an unknown API path', async () => {
    const response = await get('/api/nope')
    expect(response.status).toBe(401)
    expect(response.headers.get('Content-Type')).toContain('application/json')
  })

  it('puts the recipe into its page', async () => {
    const response = await get(`/r/${recipeId}`)
    const html = await response.text()
    expect(html).toContain('<title>Recipe | Soup &lt;b&gt;</title>')
    expect(html).toContain('<h1>Soup &lt;b&gt;</h1>')
    expect(html).not.toContain('name="description"')
  })

  it('serves the recipe as markdown', async () => {
    const response = await get(`/r/${recipeId}.md`)
    expect(response.headers.get('Content-Type')).toContain('text/markdown')
    expect(await response.text()).toContain('# Soup <b>')
  })

  it('renders the share card as a PNG', async () => {
    const response = await get(`/r/${recipeId}/og.png`)
    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Type')).toBe('image/png')
    const bytes = new Uint8Array(await response.arrayBuffer())
    expect(Array.from(bytes.slice(0, 4))).toEqual([0x89, 0x50, 0x4e, 0x47])
  })
})
