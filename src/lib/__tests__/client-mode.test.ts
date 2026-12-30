import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

async function load(mode?: string) {
  if (mode) vi.stubEnv('VITE_MODE', mode)
  vi.resetModules()
  return import('../client-mode')
}

describe('client mode', () => {
  it('saves ready as public on a server', async () => {
    const { isClientMode, READY_STATUS, statusMessageValue } = await load()
    expect(isClientMode).toBe(false)
    expect(READY_STATUS).toBe('ready_public')
    expect(statusMessageValue('ready_public')).toBe('ready_public')
    expect(statusMessageValue('ready_private')).toBe('ready_private')
  })

  it('saves ready as private in the client build and names every ready status plainly', async () => {
    const { isClientMode, READY_STATUS, statusMessageValue } = await load('client')
    expect(isClientMode).toBe(true)
    expect(READY_STATUS).toBe('ready_private')
    expect(statusMessageValue('ready_private')).toBe('ready')
    expect(statusMessageValue('ready_public')).toBe('ready')
    expect(statusMessageValue('development')).toBe('development')
  })
})
