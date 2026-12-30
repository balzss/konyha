import { afterEach, describe, expect, it, vi } from 'vitest'
import { acquireBackendLock, backendName } from '../backend-lock'

afterEach(() => vi.unstubAllGlobals())

/** A small stand-in for navigator.locks: an exclusive lock per name, held until its callback settles. */
function fakeLocks() {
  const held = new Set<string>()
  return {
    request: vi.fn(
      async (name: string, _options: unknown, callback: (lock: object | null) => unknown) => {
        if (held.has(name)) return callback(null)
        held.add(name)
        try {
          return await callback({ name })
        } finally {
          held.delete(name)
        }
      }
    ),
  }
}

describe('acquireBackendLock', () => {
  it('lets the first tab write and turns the second away', async () => {
    vi.stubGlobal('navigator', { locks: fakeLocks() })
    expect(await acquireBackendLock('konyha-client:/')).toBe(true)
    expect(await acquireBackendLock('konyha-client:/')).toBe(false)
  })

  it('locks each app path on its own', async () => {
    vi.stubGlobal('navigator', { locks: fakeLocks() })
    expect(await acquireBackendLock('konyha-client:/a/')).toBe(true)
    expect(await acquireBackendLock('konyha-client:/b/')).toBe(true)
  })

  it('lets everyone through when the browser has no Web Locks', async () => {
    vi.stubGlobal('navigator', {})
    expect(await acquireBackendLock('konyha-client:/')).toBe(true)
    expect(await acquireBackendLock('konyha-client:/')).toBe(true)
  })
})

describe('backendName', () => {
  it('names the path the app is served from, however the base is written', () => {
    expect(backendName('./', 'http://x.test/sub/app/#/settings')).toBe('konyha-client:/sub/app/')
    expect(backendName('/', 'http://x.test/anything/')).toBe('konyha-client:/')
  })
})
