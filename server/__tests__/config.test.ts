import { describe, expect, it } from 'vitest'
import { loadConfig } from '../config'

describe('loadConfig', () => {
  it('defaults to a local, read-only server', () => {
    expect(loadConfig({})).toEqual({
      port: 8080,
      host: '127.0.0.1',
      dbPath: './data/konyha.db',
      assetsDir: 'dist/client',
      authMode: 'none',
      teamDomain: '',
      policyAud: '',
      adminIdentity: '',
    })
  })

  it('reads the settings it knows', () => {
    const config = loadConfig({
      PORT: '3000',
      HOST: '0.0.0.0',
      DB_PATH: '/data/k.db',
      ASSETS_DIR: '/app/client',
      AUTH_MODE: 'cloudflare-access',
      TEAM_DOMAIN: 'team.cloudflareaccess.com',
      POLICY_AUD: 'aud',
    })
    expect(config).toMatchObject({ port: 3000, host: '0.0.0.0', dbPath: '/data/k.db' })
    expect(config).toMatchObject({
      authMode: 'cloudflare-access',
      teamDomain: 'team.cloudflareaccess.com',
    })
  })

  it('ignores the Access settings in none mode', () => {
    expect(loadConfig({ TEAM_DOMAIN: 'a', POLICY_AUD: 'b' })).toMatchObject({
      teamDomain: '',
      policyAud: '',
    })
  })

  it('fails on a mode it does not know', () => {
    expect(() => loadConfig({ AUTH_MODE: 'password' })).toThrow(/AUTH_MODE/)
  })

  it('fails when Access is missing its settings', () => {
    expect(() => loadConfig({ AUTH_MODE: 'cloudflare-access', TEAM_DOMAIN: 'a' })).toThrow(
      /POLICY_AUD/
    )
  })

  it('fails on a port that is not a port', () => {
    expect(() => loadConfig({ PORT: 'abc' })).toThrow(/PORT/)
    expect(() => loadConfig({ PORT: '70000' })).toThrow(/PORT/)
  })

  it('reads the public origin', () => {
    expect(loadConfig({ PUBLIC_URL: 'https://recipes.example.com' }).publicOrigin).toBe(
      'https://recipes.example.com'
    )
    expect(loadConfig({ PUBLIC_URL: 'https://recipes.example.com/' }).publicOrigin).toBe(
      'https://recipes.example.com'
    )
    expect(loadConfig({}).publicOrigin).toBeUndefined()
  })

  it('rejects a public URL that is not an origin', () => {
    for (const value of [
      'recipes.example.com',
      'ftp://recipes.example.com',
      'https://a.test/app',
      'https://a.test/?x=1',
    ]) {
      expect(() => loadConfig({ PUBLIC_URL: value })).toThrow(/PUBLIC_URL/)
    }
  })

  it('never turns on the auth bypass from the environment', () => {
    const config = loadConfig({ DEV_AUTH_BYPASS: 'true' })
    expect(JSON.stringify(config)).not.toContain('true')
    expect(config).not.toHaveProperty('devAuthBypass')
  })
})
