// Authorization URL, code exchange and back-channel logout.
import { type CappedResult, fetchCapped } from './safeFetch'
import { failure, type Fetcher, isJsonObject, type OidcErrorCode, type OidcFailure, parseJson } from './types'

export function authorizeUrl(input: {
  authorizationEndpoint: string
  clientId: string
  redirectUri: string
  scopes: string
  state: string
  nonce: string
  codeChallenge: string
}): string {
  const url = new URL(input.authorizationEndpoint)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('client_id', input.clientId)
  url.searchParams.set('redirect_uri', input.redirectUri)
  url.searchParams.set('scope', input.scopes)
  url.searchParams.set('state', input.state)
  url.searchParams.set('nonce', input.nonce)
  url.searchParams.set('code_challenge', input.codeChallenge)
  url.searchParams.set('code_challenge_method', 'S256')
  return url.toString()
}

function postForm(fetcher: Fetcher, url: string, body: URLSearchParams, authorization?: string): Promise<CappedResult> {
  const headers: { [name: string]: string } = {
    'Content-Type': 'application/x-www-form-urlencoded',
    Accept: 'application/json',
  }
  if (authorization) headers.Authorization = authorization
  return fetchCapped(fetcher, url, { method: 'POST', headers, body: body.toString() })
}

function basicHeader(clientId: string, clientSecret: string): string {
  // encodeURIComponent output is ASCII, so btoa is safe.
  return `Basic ${btoa(`${encodeURIComponent(clientId)}:${encodeURIComponent(clientSecret)}`)}`
}

/** The IdP's `error` code, only when it looks like a plain token (never free text). */
function errorCodeOf(text: string): string {
  const body = parseJson(text)
  const code = body !== undefined && isJsonObject(body) ? body.error : undefined
  return typeof code === 'string' && /^[A-Za-z0-9_.-]{1,64}$/.test(code) ? code : ''
}

function transportFailure(
  code: OidcErrorCode,
  result: Extract<CappedResult, { ok: false }>,
): OidcFailure {
  const network = result.reason === 'network' || result.reason === 'timeout'
  return failure(code, network ? result.detail : result.reason)
}

export async function exchangeCode(
  input: {
    tokenEndpoint: string
    clientId: string
    clientSecret: string
    redirectUri: string
    code: string
    codeVerifier: string
  },
  fetcher: Fetcher,
): Promise<{ ok: true; idToken: string } | OidcFailure> {
  const form = (withSecret: boolean): URLSearchParams => {
    const params = new URLSearchParams({
      grant_type: 'authorization_code',
      code: input.code,
      redirect_uri: input.redirectUri,
      client_id: input.clientId,
      code_verifier: input.codeVerifier,
    })
    if (withSecret) params.set('client_secret', input.clientSecret)
    return params
  }

  let result = await postForm(fetcher, input.tokenEndpoint, form(true))
  if (!result.ok) return transportFailure('token_exchange_failed', result)
  let errorCode = ''
  if (result.status < 200 || result.status >= 300) {
    errorCode = errorCodeOf(result.text)
    if (result.status === 401 || errorCode === 'invalid_client') {
      result = await postForm(fetcher, input.tokenEndpoint, form(false), basicHeader(input.clientId, input.clientSecret))
      if (!result.ok) return transportFailure('token_exchange_failed', result)
      errorCode = result.status >= 200 && result.status < 300 ? '' : errorCodeOf(result.text)
    }
  }
  if (result.status < 200 || result.status >= 300) {
    return failure('token_exchange_failed', `HTTP ${result.status}${errorCode ? ` ${errorCode}` : ''}`)
  }
  const body = parseJson(result.text)
  const idToken = body !== undefined && isJsonObject(body) ? body.id_token : undefined
  if (typeof idToken !== 'string' || idToken === '') return failure('token_response_invalid', 'id_token missing')
  return { ok: true, idToken }
}

export async function idpLogout(
  input: { logoutUrl: string; idToken: string; clientId: string; clientSecret: string },
  fetcher: Fetcher,
): Promise<{ ok: true } | OidcFailure> {
  const body = new URLSearchParams({
    id_token_hint: input.idToken,
    client_id: input.clientId,
    client_secret: input.clientSecret,
  })
  const result = await fetchCapped(fetcher, input.logoutUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: body.toString(),
    allowRedirectStatus: true,
  })
  if (!result.ok) return transportFailure('logout_failed', result)
  if (result.status >= 200 && result.status < 400) return { ok: true }
  return failure('logout_failed', `HTTP ${result.status}`)
}
