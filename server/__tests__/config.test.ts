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
      trustedHeader: 'Remote-User',
      trustedProxyHeader: '',
      turnstileSecret: '',
      turnstileSiteKey: '',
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

  it('reads the trusted header settings', () => {
    expect(loadConfig({ AUTH_MODE: 'trusted-header' })).toMatchObject({
      authMode: 'trusted-header',
      trustedHeader: 'Remote-User',
    })
    expect(
      loadConfig({ AUTH_MODE: 'trusted-header', TRUSTED_HEADER: 'X-Authentik-Email' })
    ).toMatchObject({ trustedHeader: 'X-Authentik-Email' })
  })

  it('ignores the Access settings outside cloudflare-access mode', () => {
    expect(
      loadConfig({
        AUTH_MODE: 'builtin',
        ADMIN_IDENTITY: 'a@example.com',
        TEAM_DOMAIN: 'a',
        POLICY_AUD: 'b',
      })
    ).toMatchObject({ authMode: 'builtin', teamDomain: '', policyAud: '' })
  })

  it('needs an admin email in builtin mode', () => {
    expect(() => loadConfig({ AUTH_MODE: 'builtin' })).toThrow(/ADMIN_IDENTITY/)
    expect(() => loadConfig({ AUTH_MODE: 'builtin', ADMIN_IDENTITY: 'admin' })).toThrow(
      /ADMIN_IDENTITY/
    )
    expect(
      loadConfig({ AUTH_MODE: 'builtin', ADMIN_IDENTITY: ' Admin@Example.com ' }).adminIdentity
    ).toBe('admin@example.com')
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

describe('loadConfig captcha keys', () => {
  it('reads both Turnstile keys', () => {
    expect(loadConfig({ TURNSTILE_SECRET: 's', TURNSTILE_SITE_KEY: 'k' })).toMatchObject({
      turnstileSecret: 's',
      turnstileSiteKey: 'k',
    })
  })

  it('throws when only one is set', () => {
    expect(() => loadConfig({ TURNSTILE_SECRET: 's' })).toThrow(/TURNSTILE/)
    expect(() => loadConfig({ TURNSTILE_SITE_KEY: 'k' })).toThrow(/TURNSTILE/)
  })
})
