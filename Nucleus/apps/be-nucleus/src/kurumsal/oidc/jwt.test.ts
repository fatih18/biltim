import { beforeEach, describe, expect, test } from 'bun:test'
import { clearOidcCache } from './discovery'
import { countSigningKeys, verifyIdToken } from './jwt'
import { base64UrlEncode } from './pkce'
import { makeTestIdp, type TestIdp } from './testKit'
import type { Fetcher, JsonObject } from './types'

const NOW = 1_800_000_000
const NONCE = 'nonce-1'

beforeEach(() => {
  clearOidcCache()
})

function claims(idp: TestIdp, extra: JsonObject = {}): JsonObject {
  return { iss: idp.issuer, aud: idp.clientId, sub: 'u1', exp: NOW + 300, iat: NOW, nonce: NONCE, ...extra }
}

async function verify(idp: TestIdp, idToken: string, overrides: { issuer?: string } = {}) {
  return verifyIdToken(
    { idToken, jwksUri: idp.jwksUrl, issuer: overrides.issuer ?? idp.issuer, audience: idp.clientId, nonce: NONCE, now: NOW },
    idp.fetcher,
  )
}

function codeOf(result: { ok: boolean; code?: string }): string {
  return result.ok ? 'ok' : (result.code ?? '')
}

const enc = (value: JsonObject) => base64UrlEncode(new TextEncoder().encode(JSON.stringify(value)))

describe('verifyIdToken', () => {
  test('valid token returns the payload untouched', async () => {
    const idp = await makeTestIdp()
    const payload = claims(idp, { turkishCitizenshipNumber: 'x' })
    const result = await verify(idp, await idp.signIdToken(payload))
    expect(result.ok).toBe(true)
    expect(result.ok && result.claims).toEqual(payload)
  })

  test('tampered payload fails the signature', async () => {
    const idp = await makeTestIdp()
    const [h, , s] = (await idp.signIdToken(claims(idp))).split('.')
    const forged = `${h}.${enc(claims(idp, { sub: 'admin' }))}.${s}`
    expect(codeOf(await verify(idp, forged))).toBe('id_token_signature')
  })

  test('wrong issuer; trailing slash is tolerated on both sides', async () => {
    const idp = await makeTestIdp()
    const token = await idp.signIdToken(claims(idp, { iss: 'https://evil.test' }))
    expect(codeOf(await verify(idp, token))).toBe('id_token_issuer')
    const slashed = await idp.signIdToken(claims(idp, { iss: `${idp.issuer}/` }))
    expect(codeOf(await verify(idp, slashed))).toBe('ok')
    expect(codeOf(await verify(idp, await idp.signIdToken(claims(idp)), { issuer: `${idp.issuer}//` }))).toBe('ok')
  })

  test('wrong audience', async () => {
    const idp = await makeTestIdp()
    expect(codeOf(await verify(idp, await idp.signIdToken(claims(idp, { aud: 'other' }))))).toBe('id_token_audience')
  })

  test('array audience needs azp when it has several entries', async () => {
    const idp = await makeTestIdp()
    const aud = [idp.clientId, 'other']
    expect(codeOf(await verify(idp, await idp.signIdToken(claims(idp, { aud }))))).toBe('id_token_audience')
    expect(codeOf(await verify(idp, await idp.signIdToken(claims(idp, { aud, azp: 'other' }))))).toBe('id_token_audience')
    expect(codeOf(await verify(idp, await idp.signIdToken(claims(idp, { aud, azp: idp.clientId }))))).toBe('ok')
    expect(codeOf(await verify(idp, await idp.signIdToken(claims(idp, { aud: [idp.clientId] }))))).toBe('ok')
  })

  test('expired, but within clock skew is accepted', async () => {
    const idp = await makeTestIdp()
    expect(codeOf(await verify(idp, await idp.signIdToken(claims(idp, { exp: NOW - 600 }))))).toBe('id_token_expired')
    expect(codeOf(await verify(idp, await idp.signIdToken(claims(idp, { exp: NOW - 60 }))))).toBe('ok')
    expect(codeOf(await verify(idp, await idp.signIdToken(claims(idp, { exp: 'soon' }))))).toBe('id_token_expired')
  })

  test('iat far in the future', async () => {
    const idp = await makeTestIdp()
    expect(codeOf(await verify(idp, await idp.signIdToken(claims(idp, { iat: NOW + 3600 }))))).toBe('id_token_expired')
  })

  test('wrong nonce', async () => {
    const idp = await makeTestIdp()
    expect(codeOf(await verify(idp, await idp.signIdToken(claims(idp, { nonce: 'other' }))))).toBe('id_token_nonce')
  })

  test('alg none and HS256 are refused before any key lookup', async () => {
    const idp = await makeTestIdp()
    for (const alg of ['none', 'HS256']) {
      const token = await idp.signIdToken(claims(idp), { alg, typ: 'JWT', kid: 'test-key-1' })
      expect(codeOf(await verify(idp, token))).toBe('id_token_alg')
    }
    expect(idp.calls).toEqual([])
  })

  test('unknown kid refetches exactly once, then id_token_key', async () => {
    const idp = await makeTestIdp()
    expect(codeOf(await verify(idp, await idp.signIdToken(claims(idp))))).toBe('ok')
    const jwksCalls = () => idp.calls.filter((url) => url === idp.jwksUrl).length
    expect(jwksCalls()).toBe(1)
    const token = await idp.signIdToken(claims(idp), { alg: 'RS256', typ: 'JWT', kid: 'rotated' })
    expect(codeOf(await verify(idp, token))).toBe('id_token_key')
    expect(jwksCalls()).toBe(2)
  })

  test('JWKS errors', async () => {
    const idp = await makeTestIdp()
    const token = await idp.signIdToken(claims(idp))
    const down: Fetcher = async () => new Response('x', { status: 503 })
    const unreachable = await verifyIdToken(
      { idToken: token, jwksUri: 'https://x/jwks', issuer: idp.issuer, audience: idp.clientId, nonce: NONCE, now: NOW },
      down,
    )
    expect(codeOf(unreachable)).toBe('jwks_unreachable')
    clearOidcCache()
    const bad: Fetcher = async () => new Response('{"nokeys":true}', { status: 200 })
    const invalid = await verifyIdToken(
      { idToken: token, jwksUri: 'https://x/jwks', issuer: idp.issuer, audience: idp.clientId, nonce: NONCE, now: NOW },
      bad,
    )
    expect(codeOf(invalid)).toBe('jwks_invalid')
  })

  test('malformed strings', async () => {
    const idp = await makeTestIdp()
    for (const bad of ['', 'abc', 'a.b', 'a.b.c.d', '!!.!!.!!', `${enc({ alg: 'RS256' })}.${enc({})}.`]) {
      expect(codeOf(await verify(idp, bad))).toBe('id_token_malformed')
    }
  })
})

describe('countSigningKeys', () => {
  test('counts RSA signing keys only', async () => {
    const fetcher: Fetcher = async () =>
      new Response(
        JSON.stringify({
          keys: [
            { kty: 'RSA', kid: 'a', use: 'sig', n: 'x', e: 'AQAB' },
            { kty: 'RSA', kid: 'b', n: 'x', e: 'AQAB' },
            { kty: 'RSA', kid: 'c', use: 'enc', n: 'x', e: 'AQAB' },
            { kty: 'EC', kid: 'd', use: 'sig' },
          ],
        }),
        { status: 200 },
      )
    const result = await countSigningKeys('https://x/jwks', fetcher)
    expect(result.ok && result.count).toBe(2)
    const idp = await makeTestIdp()
    const real = await countSigningKeys(idp.jwksUrl, idp.fetcher)
    expect(real.ok && real.count).toBe(1)
    const down = await countSigningKeys('https://x/jwks', async () => new Response('x', { status: 500 }))
    expect(codeOf(down)).toBe('jwks_unreachable')
  })
})

describe('key and claim hardening', () => {
  test('a kid pointing at a use:enc key is refused', async () => {
    const idp = await makeTestIdp({ jwkExtra: { use: 'enc' } })
    const result = await verify(idp, await idp.signIdToken(claims(idp)))
    expect(codeOf(result)).toBe('id_token_key')
  })

  test('a key alg that differs from the token alg is refused', async () => {
    const idp = await makeTestIdp({ jwkExtra: { alg: 'RS384' } })
    expect(codeOf(await verify(idp, await idp.signIdToken(claims(idp))))).toBe('id_token_alg')
  })

  test('a 1024-bit key is refused', async () => {
    const idp = await makeTestIdp({ modulusLength: 1024 })
    const result = await verify(idp, await idp.signIdToken(claims(idp)))
    expect(codeOf(result)).toBe('id_token_key')
    expect(!result.ok && result.detail).toBe('key too short')
  })

  test('nbf in the future is refused; past, within skew and absent pass', async () => {
    const idp = await makeTestIdp()
    const future = await verify(idp, await idp.signIdToken(claims(idp, { nbf: NOW + 3600 })))
    expect(codeOf(future)).toBe('id_token_expired')
    expect(!future.ok && future.detail).toBe('not yet valid')
    expect(codeOf(await verify(idp, await idp.signIdToken(claims(idp, { nbf: NOW - 10 }))))).toBe('ok')
    expect(codeOf(await verify(idp, await idp.signIdToken(claims(idp, { nbf: NOW + 60 }))))).toBe('ok')
    expect(codeOf(await verify(idp, await idp.signIdToken(claims(idp, { nbf: 'later' }))))).toBe('id_token_expired')
  })

  test('JWKS answering 302 is refused and not followed', async () => {
    const idp = await makeTestIdp({ faults: { jwks: 'redirect' } })
    const result = await verify(idp, await idp.signIdToken(claims(idp)))
    expect(codeOf(result)).toBe('jwks_unreachable')
    expect(idp.calls).toEqual([idp.jwksUrl])
  })

  test('JWKS body over 256 KB is refused', async () => {
    const idp = await makeTestIdp({ faults: { jwks: 'oversize' } })
    expect(codeOf(await verify(idp, await idp.signIdToken(claims(idp))))).toBe('jwks_invalid')
    const counted = await countSigningKeys(idp.jwksUrl, idp.fetcher)
    expect(codeOf(counted)).toBe('jwks_invalid')
  })
})
