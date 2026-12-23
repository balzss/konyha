import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileAssets } from '../assets'

let parent: string
let assets: ReturnType<typeof fileAssets>
const get = (path: string) => assets.fetch(new URL(path, 'https://assets.invalid'))

beforeAll(() => {
  parent = mkdtempSync(join(tmpdir(), 'konyha-assets-'))
  const root = join(parent, 'client')
  mkdirSync(join(root, 'assets'), { recursive: true })
  writeFileSync(join(root, 'index.html'), '<html></html>')
  writeFileSync(join(root, 'assets', 'app.js'), 'console.log(1)')
  writeFileSync(join(root, 'manifest.webmanifest'), '{}')
  writeFileSync(join(parent, 'secret.txt'), 'secret')
  assets = fileAssets(root)
})

afterAll(() => rmSync(parent, { recursive: true, force: true }))

describe('fileAssets', () => {
  it('serves a file with its content type', async () => {
    const response = await get('/assets/app.js')
    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Type')).toContain('text/javascript')
    expect(await response.text()).toBe('console.log(1)')
    expect((await get('/manifest.webmanifest')).headers.get('Content-Type')).toBe(
      'application/manifest+json'
    )
  })

  it('serves index.html for the root', async () => {
    const response = await get('/')
    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Type')).toContain('text/html')
  })

  it('returns 404 for a missing file', async () => {
    expect((await get('/assets/missing.js')).status).toBe(404)
  })

  it('does not leave its directory', async () => {
    for (const path of [
      '/../secret.txt',
      '/%2e%2e/secret.txt',
      '/assets/%2e%2e/%2e%2e/secret.txt',
      '/%zz',
    ]) {
      expect((await get(path)).status).toBe(404)
    }
  })
})
