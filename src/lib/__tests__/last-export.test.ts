import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getLastExport, markExported } from '../last-export'

function memoryStorage() {
  const values = new Map<string, string>()
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    keys: () => [...values.keys()],
  }
}

beforeEach(() => {
  // The client build's base is relative, so the path comes from the page
  vi.stubEnv('BASE_URL', './')
  vi.stubGlobal('location', { href: 'http://x.test/sub/app/#/settings' })
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('last export', () => {
  it('is null until something is exported, then the time of the export', () => {
    vi.stubGlobal('localStorage', memoryStorage())
    expect(getLastExport()).toBeNull()
    markExported(new Date('2026-12-30T10:00:00.000Z'))
    expect(getLastExport()?.toISOString()).toBe('2026-12-30T10:00:00.000Z')
  })

  it('keeps one value per app path', () => {
    const storage = memoryStorage()
    vi.stubGlobal('localStorage', storage)
    markExported()
    expect(storage.keys()).toEqual(['konyha-client:/sub/app/:last-export'])
  })

  it('ignores a value it cannot read', () => {
    const storage = memoryStorage()
    storage.setItem('konyha-client:/sub/app/:last-export', 'not a date')
    vi.stubGlobal('localStorage', storage)
    expect(getLastExport()).toBeNull()
  })

  it('works without storage', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    })
    expect(getLastExport()).toBeNull()
    expect(() => markExported()).not.toThrow()
  })
})
