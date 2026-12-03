import { describe, expect, test } from 'bun:test'
import { authorizeUrl, exchangeCode, idpLogout } from './idp'
import { makeTestIdp } from './testKit'
import type { Fetcher } from './types'

const base = {
  clientId: 'biltim-test',
  redirectUri: 'https://app.test/cb',
  scopes: 'openid profile',
  state: 'st',
  nonce: 'no',
  codeChallenge: 'ch',
}

describe('authorizeUrl', () => {
  test('carries every parameter', () => {
    const url = new URL(authorizeUrl({ authorizationEndpoint: 'https://idp/auth', ...base }))
    expect(url.origin + url.pathname).toBe('https://idp/auth')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      response_type: 'code',
      client_id: 'biltim-test',
      redirect_uri: 'https://app.test/cb',
      scope: 'openid profile',
      state: 'st',
      nonce: 'no',
      code_challenge: 'ch',
      code_challenge_method: 'S256',
    })
  })
  test('keeps an existing query string', () => {
    const url = new URL(authorizeUrl({ authorizationEndpoint: 'https://idp/auth?kc_idp_hint=x', ...base }))
    expect(url.searchParams.get('kc_idp_hint')).toBe('x')
    expect(url.searchParams.get('state')).toBe('st')
  })
})

async function exchange(idp: Awaited<ReturnType<typeof makeTestIdp>>) {
  return exchangeCode(
    {
      tokenEndpoint: idp.tokenUrl,
      clientId: idp.clientId,
      clientSecret: idp.clientSecret,
      redirectUri: 'https://app.test/cb',
      code: 'the-auth-code',
      codeVerifier: 'the-verifier',
    },
    idp.fetcher,
  )
}

describe('exchangeCode', () => {
  test('happy path with client_secret_post', async () => {
    const idp = await makeTestIdp()
    idp.nextIdToken('tok.en.value')
    const result = await exchange(idp)
    expect(result).toEqual({ ok: true, idToken: 'tok.en.value' })
    expect(idp.calls).toEqual([idp.tokenUrl])
  })

  test('retries once with Basic auth when the IdP wants it', async () => {
    const idp = await makeTestIdp()
    idp.setTokenAuth('basic')
    idp.nextIdToken('tok.en.value')
    const result = await exchange(idp)
    expect(result.ok).toBe(true)
    expect(idp.calls.length).toBe(2)
  })

  test('failure detail carries no secret or code', async () => {
    const idp = await makeTestIdp()
    const fetcher: Fetcher = async () =>
      new Response(JSON.stringify({ error: 'invalid_grant', error_description: 'code the-auth-code bad' }), {
        status: 400,
      })
    const result = await exchangeCode(
      {
        tokenEndpoint: idp.tokenUrl,
        clientId: idp.clientId,
        clientSecret: idp.clientSecret,
        redirectUri: 'https://app.test/cb',
        code: 'the-auth-code',
        codeVerifier: 'the-verifier',
      },
      fetcher,
    )
    expect(!result.ok && result.code).toBe('token_exchange_failed')
    const detail = !result.ok ? result.detail : ''
    expect(detail).toBe('HTTP 400 invalid_grant')
    for (const secret of [idp.clientSecret, 'the-auth-code', 'the-verifier']) expect(detail).not.toContain(secret)
  })

  test('wrong credentials in both modes fail after one retry', async () => {
    const idp = await makeTestIdp()
    const fetcher: Fetcher = async () => new Response('{"error":"invalid_client"}', { status: 401 })
    const calls: number[] = []
    const result = await exchangeCode(
      { tokenEndpoint: idp.tokenUrl, clientId: 'a', clientSecret: 'b', redirectUri: 'r', code: 'c', codeVerifier: 'v' },
      async (url, init) => {
        calls.push(1)
        return fetcher(url, init)
      },
    )
    expect(calls.length).toBe(2)
    expect(!result.ok && result.detail).toBe('HTTP 401 invalid_client')
  })

  test('missing id_token', async () => {
    const idp = await makeTestIdp()
    const result = await exchange(idp)
    expect(!result.ok && result.code).toBe('token_response_invalid')
  })
})

describe('idpLogout', () => {
  test('sends exactly id_token_hint, client_id, client_secret', async () => {
    const idp = await makeTestIdp()
    const result = await idpLogout(
      { logoutUrl: idp.logoutUrl, idToken: 'a.b.c', clientId: idp.clientId, clientSecret: idp.clientSecret },
      idp.fetcher,
    )
    expect(result.ok).toBe(true)
    const params = new URLSearchParams(idp.logoutBodies[0] ?? '')
    expect([...params.keys()].sort()).toEqual(['client_id', 'client_secret', 'id_token_hint'])
    expect(params.get('id_token_hint')).toBe('a.b.c')
  })

  test('reports failure on 500 without leaking input', async () => {
    const fetcher: Fetcher = async () => new Response('boom', { status: 500 })
    const result = await idpLogout({ logoutUrl: 'https://x/l', idToken: 'a.b.c', clientId: 'c', clientSecret: 's' }, fetcher)
    expect(!result.ok && result.code).toBe('logout_failed')
    expect(!result.ok && result.detail).toBe('HTTP 500')
  })
})

describe('hardening', () => {
  test('token endpoint answering 302 is refused and not followed', async () => {
    const idp = await makeTestIdp({ faults: { token: 'redirect' } })
    const result = await exchange(idp)
    expect(!result.ok && result.code).toBe('token_exchange_failed')
    expect(!result.ok && result.detail).toBe('redirect')
    expect(idp.calls).toEqual([idp.tokenUrl])
  })

  test('token body over 256 KB is refused', async () => {
    const idp = await makeTestIdp({ faults: { token: 'oversize' } })
    const result = await exchange(idp)
    expect(!result.ok && result.code).toBe('token_exchange_failed')
    expect(!result.ok && result.detail).toBe('too_large')
  })

  test('token endpoint with credentials in the URL is invalid_url', async () => {
    const idp = await makeTestIdp()
    const result = await exchangeCode(
      { tokenEndpoint: 'https://u:p@idp.test/t', clientId: 'a', clientSecret: 'b', redirectUri: 'r', code: 'c', codeVerifier: 'v' },
      idp.fetcher,
    )
    expect(!result.ok && result.detail).toBe('invalid_url')
    expect(idp.calls).toEqual([])
  })

  test('logout answering 302 still counts as done', async () => {
    const fetcher: Fetcher = async () => new Response(null, { status: 302, headers: { Location: 'https://x/after' } })
    const result = await idpLogout({ logoutUrl: 'https://x/l', idToken: 'a.b.c', clientId: 'c', clientSecret: 's' }, fetcher)
    expect(result.ok).toBe(true)
  })

  test('a network error on logout is reported by name only', async () => {
    const fetcher: Fetcher = async () => {
      throw new TypeError('connect ECONNREFUSED')
    }
    const result = await idpLogout({ logoutUrl: 'https://x/l', idToken: 'a.b.c', clientId: 'c', clientSecret: 's' }, fetcher)
    expect(!result.ok && result.detail).toBe('TypeError')
  })
})
