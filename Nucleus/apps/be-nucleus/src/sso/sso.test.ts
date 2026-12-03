import { describe, expect, test } from 'bun:test'
import { SSO_NOT_CONFIGURED_LOCATION, enforceSsoGate } from './gate'
import { secretsKeyFrom, withSecretsKey } from './secretsKey'
import { SSO_ENV_NAMES, isSsoReady, missingKeys } from './settings'
import { readSsoReady, ssoStatus } from './status'

const ALL = new Set(['clientId', 'clientSecret', 'tenantId', 'redirectUri'])
const reader = (keys: string[]) => async () => new Set(keys)
const get = (path: string) => new Request(`http://localhost:1001${path}`)

describe('Microsoft sign-in readiness', () => {
  test('all four stored: ready', () => {
    expect(isSsoReady(ALL, {})).toBe(true)
  })

  test('nothing stored and no env: every key is missing', () => {
    expect(missingKeys(new Set(), {})).toEqual(['clientId', 'clientSecret', 'tenantId', 'redirectUri'])
  })

  test('a missing tenant ID alone keeps it closed (no multi-tenant "common" fallback)', () => {
    expect(missingKeys(new Set(['clientId', 'clientSecret', 'redirectUri']), {})).toEqual(['tenantId'])
  })

  test('the environment variables config.json names fill the gaps', () => {
    const env = { [SSO_ENV_NAMES.tenantId]: 'tenant', [SSO_ENV_NAMES.redirectUri]: 'https://5s.example/x' }
    expect(isSsoReady(new Set(['clientId', 'clientSecret']), env)).toBe(true)
  })

  test('a blank environment variable does not count', () => {
    expect(isSsoReady(new Set(['clientId', 'clientSecret', 'redirectUri']), { [SSO_ENV_NAMES.tenantId]: '  ' })).toBe(false)
  })

  test('readSsoReady combines the store and the environment', async () => {
    expect(await readSsoReady(reader([...ALL]), {})).toBe(true)
    expect(await readSsoReady(reader(['clientId']), {})).toBe(false)
  })
})

describe('ssoStatus', () => {
  test('answers both flags, each from its own reader', async () => {
    expect(await ssoStatus(async () => true, async () => false)).toEqual({ microsoft: true, kurumsal: false })
    expect(await ssoStatus(async () => false, async () => true)).toEqual({ microsoft: false, kurumsal: true })
  })
})

describe('enforceSsoGate', () => {
  test('not ready: the authorize route redirects to the login page with the reason', async () => {
    const refusal = await enforceSsoGate(get('/auth/oauth/microsoft'), reader(['clientId', 'clientSecret']), {})
    expect(refusal?.status).toBe(302)
    expect(refusal?.headers.get('Location')).toBe(SSO_NOT_CONFIGURED_LOCATION)
  })

  test('not ready: the callback is closed too', async () => {
    const refusal = await enforceSsoGate(get('/auth/oauth/microsoft/callback?code=x&state=y'), reader([]), {})
    expect(refusal?.status).toBe(302)
  })

  test('ready: the request goes on to nucleus', async () => {
    expect(await enforceSsoGate(get('/auth/oauth/microsoft'), reader([...ALL]), {})).toBeUndefined()
  })

  test('other paths are never read, ready or not', async () => {
    const fails = async (): Promise<Set<string>> => {
      throw new Error('should not be read')
    }
    expect(await enforceSsoGate(get('/auth/oauth/microsoftx'), fails, {})).toBeUndefined()
    expect(await enforceSsoGate(get('/auth/login'), fails, {})).toBeUndefined()
    expect(await enforceSsoGate(new Request('http://localhost/auth/oauth/microsoft', { method: 'POST' }), fails, {})).toBeUndefined()
  })
})

describe('secrets master key', () => {
  test('NUCLEUS_SECRETS_KEY wins when set', () => {
    expect(secretsKeyFrom({ NUCLEUS_SECRETS_KEY: 'explicit-key', SESSION_TOKEN_SECRET: 's' })).toBe('explicit-key')
  })

  test('otherwise derived from SESSION_TOKEN_SECRET: stable, not the secret itself, not env-name shaped', () => {
    const a = secretsKeyFrom({ SESSION_TOKEN_SECRET: 'session-secret' })
    expect(a).toBe(secretsKeyFrom({ SESSION_TOKEN_SECRET: 'session-secret' }))
    expect(a).not.toBe('session-secret')
    expect(a).toMatch(/^[0-9a-f]{64}$/)
    expect(secretsKeyFrom({ SESSION_TOKEN_SECRET: 'other' })).not.toBe(a)
  })

  test('neither set: no key, options untouched', () => {
    const options = { secrets: { enabled: true, encryptionKey: 'NUCLEUS_SECRETS_KEY' } }
    expect(secretsKeyFrom({})).toBeUndefined()
    expect(withSecretsKey(options, {})).toBe(options)
  })

  test('the key is written into secrets.encryptionKey and nothing else changes', () => {
    const options = { secrets: { enabled: true, encryptionKey: 'NUCLEUS_SECRETS_KEY' } }
    const out = withSecretsKey(options, { SESSION_TOKEN_SECRET: 's' })
    expect(out.secrets?.enabled).toBe(true)
    expect(out.secrets?.encryptionKey).toBe(secretsKeyFrom({ SESSION_TOKEN_SECRET: 's' }))
    expect(options.secrets.encryptionKey).toBe('NUCLEUS_SECRETS_KEY')
  })
})
