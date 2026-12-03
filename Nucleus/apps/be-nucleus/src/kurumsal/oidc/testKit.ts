// In-memory identity provider for tests. No bun:test imports.
import { base64UrlEncode } from './pkce'
import { MAX_BODY_BYTES } from './safeFetch'
import type { Fetcher, JsonObject } from './types'

export type TestIdp = {
  issuer: string
  clientId: string
  clientSecret: string
  fetcher: Fetcher
  /** Every URL the fetcher was asked for, in order. */
  calls: string[]
  signIdToken(claims: JsonObject, header?: JsonObject): Promise<string>
  nextIdToken(token: string): undefined
  tokenAuth: 'post' | 'basic'
  setTokenAuth(mode: 'post' | 'basic'): undefined
  logoutBodies: string[]
  authorizationUrl: string
  tokenUrl: string
  jwksUrl: string
  logoutUrl: string
  /** The address every 'redirect' fault points at; a correct client never requests it. */
  movedUrl: string
}

/** 'redirect' answers 302 with a Location; 'oversize' answers a body above the size cap. */
export type IdpFault = 'redirect' | 'oversize'

export type TestIdpOptions = {
  issuer?: string
  kid?: string
  /** The `issuer` the discovery document claims, when it should differ from the real one. */
  discoveryIssuer?: string
  faults?: { discovery?: IdpFault; jwks?: IdpFault; token?: IdpFault }
  /** Merged over the published key (for example `{ use: 'enc' }` or `{ alg: 'RS384' }`). */
  jwkExtra?: JsonObject
  modulusLength?: number
}

function faultResponse(fault: IdpFault, movedUrl: string): Response {
  if (fault === 'redirect') return new Response(null, { status: 302, headers: { Location: movedUrl } })
  return new Response('x'.repeat(MAX_BODY_BYTES + 1), { status: 200 })
}

function json(status: number, body: JsonObject): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function encodeJson(value: JsonObject): string {
  return base64UrlEncode(new TextEncoder().encode(JSON.stringify(value)))
}

export async function makeTestIdp(options?: TestIdpOptions): Promise<TestIdp> {
  const issuer = (options?.issuer ?? 'https://idp.test/realms/kurum').replace(/\/+$/, '')
  const kid = options?.kid ?? 'test-key-1'
  const pair = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: options?.modulusLength ?? 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify'],
  )
  const publicJwk = await crypto.subtle.exportKey('jwk', pair.publicKey)
  const jwk: JsonObject = { kty: 'RSA', n: publicJwk.n ?? '', e: publicJwk.e ?? '', kid, use: 'sig', alg: 'RS256', ...options?.jwkExtra }

  const authorizationUrl = `${issuer}/protocol/openid-connect/auth`
  const tokenUrl = `${issuer}/protocol/openid-connect/token`
  const jwksUrl = `${issuer}/protocol/openid-connect/certs`
  const logoutUrl = `${issuer}/protocol/openid-connect/logout`
  const clientId = 'biltim-test'
  const clientSecret = 'test-secret-value'
  let pendingToken = ''

  const idp: TestIdp = {
    issuer,
    clientId,
    clientSecret,
    calls: [],
    logoutBodies: [],
    tokenAuth: 'post',
    authorizationUrl,
    tokenUrl,
    jwksUrl,
    logoutUrl,
    movedUrl: `${issuer}/moved`,
    async signIdToken(claims, header) {
      const head: JsonObject = header ?? { alg: 'RS256', typ: 'JWT', kid }
      const signingInput = `${encodeJson(head)}.${encodeJson(claims)}`
      const signature = await crypto.subtle.sign(
        'RSASSA-PKCS1-v1_5',
        pair.privateKey,
        new TextEncoder().encode(signingInput),
      )
      return `${signingInput}.${base64UrlEncode(new Uint8Array(signature))}`
    },
    nextIdToken(token) {
      pendingToken = token
    },
    setTokenAuth(mode) {
      idp.tokenAuth = mode
    },
    fetcher: async (input, init) => {
      idp.calls.push(input)
      const body = new URLSearchParams(String(init?.body ?? ''))
      const faults = options?.faults
      if (input === `${issuer}/.well-known/openid-configuration`) {
        if (faults?.discovery) return faultResponse(faults.discovery, idp.movedUrl)
        return json(200, {
          issuer: options?.discoveryIssuer ?? issuer,
          authorization_endpoint: authorizationUrl,
          token_endpoint: tokenUrl,
          jwks_uri: jwksUrl,
          end_session_endpoint: logoutUrl,
        })
      }
      if (input === jwksUrl) {
        return faults?.jwks ? faultResponse(faults.jwks, idp.movedUrl) : json(200, { keys: [jwk] })
      }
      if (input === tokenUrl) {
        if (faults?.token) return faultResponse(faults.token, idp.movedUrl)
        const authorization = new Headers(init?.headers).get('authorization') ?? ''
        const expectedBasic = `Basic ${btoa(`${encodeURIComponent(clientId)}:${encodeURIComponent(clientSecret)}`)}`
        const authed =
          idp.tokenAuth === 'post'
            ? body.get('client_id') === clientId && body.get('client_secret') === clientSecret
            : authorization === expectedBasic && !body.has('client_secret')
        if (!authed) return json(401, { error: 'invalid_client' })
        const answer: JsonObject = { access_token: 'access-token', token_type: 'Bearer' }
        if (pendingToken) answer.id_token = pendingToken
        return json(200, answer)
      }
      if (input === logoutUrl) {
        idp.logoutBodies.push(body.toString())
        return new Response(null, { status: 200 })
      }
      return new Response('not found', { status: 404 })
    },
  }
  return idp
}
