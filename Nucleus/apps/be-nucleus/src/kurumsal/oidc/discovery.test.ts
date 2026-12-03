import { beforeEach, describe, expect, test } from 'bun:test'
import { clearOidcCache, discoveryUrl, resolveEndpoints } from './discovery'
import { makeTestIdp } from './testKit'
import type { Fetcher } from './types'

const none = { authorizationUrl: '', tokenUrl: '', jwksUrl: '' }

beforeEach(() => {
  clearOidcCache()
})

describe('discoveryUrl', () => {
  test('adds the well-known path', () => {
    expect(discoveryUrl('https://x/realms/a')).toBe('https://x/realms/a/.well-known/openid-configuration')
  })
  test('removes trailing slashes and whitespace', () => {
    expect(discoveryUrl(' https://x/realms/a// ')).toBe('https://x/realms/a/.well-known/openid-configuration')
  })
  test('keeps a path', () => {
    expect(discoveryUrl('https://x/idp/')).toBe('https://x/idp/.well-known/openid-configuration')
  })
})

describe('resolveEndpoints', () => {
  test('happy path', async () => {
    const idp = await makeTestIdp()
    const result = await resolveEndpoints({ issuer: `${idp.issuer}/`, overrides: none }, idp.fetcher)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.endpoints).toEqual({
      issuer: idp.issuer,
      authorizationEndpoint: idp.authorizationUrl,
      tokenEndpoint: idp.tokenUrl,
      jwksUri: idp.jwksUrl,
      endSessionEndpoint: idp.logoutUrl,
      mode: 'discovery',
    })
  })

  test('three overrides: no network call, manual mode', async () => {
    const idp = await makeTestIdp()
    const result = await resolveEndpoints(
      {
        issuer: 'https://idp.test/realms/kurum//',
        overrides: { authorizationUrl: 'https://a/auth', tokenUrl: 'https://a/token', jwksUrl: 'https://a/certs' },
      },
      idp.fetcher,
    )
    expect(idp.calls).toEqual([])
    expect(result.ok && result.endpoints.mode).toBe('manual')
    expect(result.ok && result.endpoints.issuer).toBe('https://idp.test/realms/kurum')
    expect(result.ok && result.endpoints.endSessionEndpoint).toBe('')
  })

  test('one override replaces one discovered endpoint', async () => {
    const idp = await makeTestIdp()
    const result = await resolveEndpoints(
      { issuer: idp.issuer, overrides: { ...none, tokenUrl: 'https://internal/token' } },
      idp.fetcher,
    )
    expect(result.ok && result.endpoints.tokenEndpoint).toBe('https://internal/token')
    expect(result.ok && result.endpoints.jwksUri).toBe(idp.jwksUrl)
    expect(result.ok && result.endpoints.mode).toBe('discovery')
  })

  test('invalid document', async () => {
    const fetcher: Fetcher = async () => new Response(JSON.stringify({ issuer: 'https://x' }), { status: 200 })
    const result = await resolveEndpoints({ issuer: 'https://x', overrides: none }, fetcher)
    expect(!result.ok && result.code).toBe('discovery_invalid')
  })

  test('not JSON', async () => {
    const fetcher: Fetcher = async () => new Response('<html>', { status: 200 })
    const result = await resolveEndpoints({ issuer: 'https://x', overrides: none }, fetcher)
    expect(!result.ok && result.code).toBe('discovery_invalid')
  })

  test('unreachable: network error and HTTP status', async () => {
    const down: Fetcher = async () => {
      throw new TypeError('connect ECONNREFUSED secret-host')
    }
    const first = await resolveEndpoints({ issuer: 'https://x', overrides: none }, down)
    expect(!first.ok && first.code).toBe('discovery_unreachable')
    expect(!first.ok && first.detail).toBe('TypeError')
    const notFound: Fetcher = async () => new Response('x', { status: 404 })
    const second = await resolveEndpoints({ issuer: 'https://x', overrides: none }, notFound)
    expect(!second.ok && second.detail).toBe('HTTP 404')
  })

  test('non-http scheme is refused', async () => {
    const fetcher: Fetcher = async () =>
      new Response(
        JSON.stringify({
          issuer: 'https://x',
          authorization_endpoint: 'javascript:alert(1)',
          token_endpoint: 'https://x/t',
          jwks_uri: 'https://x/j',
        }),
        { status: 200 },
      )
    const result = await resolveEndpoints({ issuer: 'https://x', overrides: none }, fetcher)
    expect(!result.ok && result.code).toBe('discovery_invalid')
    const override = await resolveEndpoints(
      { issuer: 'https://x', overrides: { authorizationUrl: 'ftp://x', tokenUrl: 'https://x/t', jwksUrl: 'https://x/j' } },
      fetcher,
    )
    expect(!override.ok && override.code).toBe('discovery_invalid')
  })

  test('cache: one call, then a second after clearOidcCache', async () => {
    const idp = await makeTestIdp()
    await resolveEndpoints({ issuer: idp.issuer, overrides: none }, idp.fetcher)
    await resolveEndpoints({ issuer: idp.issuer, overrides: none }, idp.fetcher)
    expect(idp.calls.length).toBe(1)
    clearOidcCache()
    await resolveEndpoints({ issuer: idp.issuer, overrides: none }, idp.fetcher)
    expect(idp.calls.length).toBe(2)
  })
})

describe('hardening', () => {
  test('issuer equal with or without a trailing slash passes', async () => {
    const idp = await makeTestIdp({ discoveryIssuer: 'https://idp.test/realms/kurum/' })
    const result = await resolveEndpoints({ issuer: 'https://idp.test/realms/kurum', overrides: none }, idp.fetcher)
    expect(result.ok).toBe(true)
    clearOidcCache()
    const plain = await makeTestIdp()
    const slashed = await resolveEndpoints({ issuer: ` ${plain.issuer}// `, overrides: none }, plain.fetcher)
    expect(slashed.ok).toBe(true)
  })

  test('a different issuer is discovery_invalid and is not cached', async () => {
    const idp = await makeTestIdp({ discoveryIssuer: 'https://evil.test/realms/kurum' })
    for (let attempt = 1; attempt <= 2; attempt++) {
      const result = await resolveEndpoints({ issuer: idp.issuer, overrides: none }, idp.fetcher)
      expect(!result.ok && result.code).toBe('discovery_invalid')
      expect(!result.ok && result.detail).toBe('issuer mismatch')
      expect(idp.calls.length).toBe(attempt)
    }
  })

  test('a document failing a later check is not cached either', async () => {
    const fetcher: Fetcher = async () =>
      new Response(JSON.stringify({ issuer: 'https://x', authorization_endpoint: 'ftp://x' }), { status: 200 })
    await resolveEndpoints({ issuer: 'https://x', overrides: none }, fetcher)
    const idp = await makeTestIdp()
    expect((await resolveEndpoints({ issuer: 'https://x', overrides: none }, idp.fetcher)).ok).toBe(false)
    expect(idp.calls.length).toBe(1)
  })

  test('a 302 is refused and its Location is never requested', async () => {
    const idp = await makeTestIdp({ faults: { discovery: 'redirect' } })
    const result = await resolveEndpoints({ issuer: idp.issuer, overrides: none }, idp.fetcher)
    expect(!result.ok && result.code).toBe('discovery_unreachable')
    expect(!result.ok && result.detail).toContain('redirect')
    expect(idp.calls).not.toContain(idp.movedUrl)
    expect(idp.calls.length).toBe(1)
  })

  test('a body over 256 KB is refused', async () => {
    const idp = await makeTestIdp({ faults: { discovery: 'oversize' } })
    const result = await resolveEndpoints({ issuer: idp.issuer, overrides: none }, idp.fetcher)
    expect(!result.ok && result.code).toBe('discovery_invalid')
    expect(!result.ok && result.detail).toBe('document too large')
  })

  test('an issuer with credentials is not fetched', async () => {
    const idp = await makeTestIdp()
    const result = await resolveEndpoints({ issuer: 'https://user:pw@idp.test/realms/kurum', overrides: none }, idp.fetcher)
    expect(!result.ok && result.code).toBe('discovery_invalid')
    expect(idp.calls).toEqual([])
  })
})
