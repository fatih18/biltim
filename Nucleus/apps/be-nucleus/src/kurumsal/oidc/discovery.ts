// OIDC endpoint resolution: discovery document or manual overrides.
import { clearJwksCache } from './jwt'
import { fetchCapped } from './safeFetch'
import { type Endpoints, failure, type Fetcher, isJsonObject, type JsonObject, type OidcFailure, parseJson } from './types'

export type EndpointOverrides = { authorizationUrl: string; tokenUrl: string; jwksUrl: string }

const CACHE_MS = 10 * 60 * 1000
const discoveryCache = new Map<string, { at: number; doc: JsonObject }>()

export function clearOidcCache(): undefined {
  discoveryCache.clear()
  clearJwksCache()
}

function stripSlashes(value: string): string {
  return value.trim().replace(/\/+$/, '')
}

export function discoveryUrl(issuer: string): string {
  return `${stripSlashes(issuer)}/.well-known/openid-configuration`
}

function isHttpUrl(value: string): boolean {
  try {
    const protocol = new URL(value).protocol
    return protocol === 'http:' || protocol === 'https:'
  } catch {
    return false
  }
}

function text(doc: JsonObject, key: string): string | undefined {
  const value = doc[key]
  return typeof value === 'string' && value !== '' ? value : undefined
}

type Loaded = { ok: true; doc: JsonObject; fresh: boolean } | OidcFailure

/** Reads the discovery document. Nothing is cached here: the caller caches after every check passed. */
async function loadDocument(issuer: string, fetcher: Fetcher): Promise<Loaded> {
  const cached = discoveryCache.get(stripSlashes(issuer))
  if (cached && Date.now() - cached.at < CACHE_MS) return { ok: true, doc: cached.doc, fresh: false }
  const result = await fetchCapped(fetcher, discoveryUrl(issuer), { headers: { Accept: 'application/json' } })
  if (!result.ok) {
    if (result.reason === 'too_large') return failure('discovery_invalid', 'document too large')
    if (result.reason === 'invalid_url') return failure('discovery_invalid', 'issuer is not a plain http(s) URL')
    return failure('discovery_unreachable', result.reason === 'redirect' ? `redirect ${result.detail}` : result.detail)
  }
  if (result.status < 200 || result.status >= 300) return failure('discovery_unreachable', `HTTP ${result.status}`)
  const body = parseJson(result.text)
  if (body === undefined || !isJsonObject(body)) return failure('discovery_invalid', 'not a JSON object')
  return { ok: true, doc: body, fresh: true }
}

export async function resolveEndpoints(
  input: { issuer: string; overrides: EndpointOverrides },
  fetcher: Fetcher,
): Promise<{ ok: true; endpoints: Endpoints } | OidcFailure> {
  const { overrides } = input
  const authOverride = overrides.authorizationUrl.trim()
  const tokenOverride = overrides.tokenUrl.trim()
  const jwksOverride = overrides.jwksUrl.trim()
  const given = [authOverride, tokenOverride, jwksOverride].filter((url) => url !== '')
  if (given.some((url) => !isHttpUrl(url))) return failure('discovery_invalid', 'override is not an http(s) URL')

  if (given.length === 3) {
    return {
      ok: true,
      endpoints: {
        issuer: stripSlashes(input.issuer),
        authorizationEndpoint: authOverride,
        tokenEndpoint: tokenOverride,
        jwksUri: jwksOverride,
        endSessionEndpoint: '',
        mode: 'manual',
      },
    }
  }

  const loaded = await loadDocument(input.issuer, fetcher)
  if (!loaded.ok) return loaded
  const { doc } = loaded
  const issuer = text(doc, 'issuer')
  const authorization = authOverride || text(doc, 'authorization_endpoint')
  const token = tokenOverride || text(doc, 'token_endpoint')
  const jwks = jwksOverride || text(doc, 'jwks_uri')
  if (!issuer || !authorization || !token || !jwks) return failure('discovery_invalid', 'required field missing')
  if (stripSlashes(issuer) !== stripSlashes(input.issuer)) return failure('discovery_invalid', 'issuer mismatch')
  const endSession = text(doc, 'end_session_endpoint') ?? ''
  const urls = [authorization, token, jwks, ...(endSession ? [endSession] : [])]
  if (urls.some((url) => !isHttpUrl(url))) return failure('discovery_invalid', 'endpoint is not an http(s) URL')
  if (loaded.fresh) discoveryCache.set(stripSlashes(input.issuer), { at: Date.now(), doc })
  return {
    ok: true,
    endpoints: {
      issuer: stripSlashes(issuer),
      authorizationEndpoint: authorization,
      tokenEndpoint: token,
      jwksUri: jwks,
      endSessionEndpoint: endSession,
      mode: 'discovery',
    },
  }
}
