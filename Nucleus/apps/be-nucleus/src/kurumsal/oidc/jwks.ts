// JWKS download, cache and key selection for id_token verification.
import { base64UrlDecode } from './pkce'
import { fetchCapped } from './safeFetch'
import { failure, type Fetcher, isJsonObject, type Json, type JsonObject, type OidcFailure, parseJson } from './types'

export const MIN_RSA_BITS = 2048

const CACHE_MS = 10 * 60 * 1000
const jwksCache = new Map<string, { at: number; keys: JsonObject[] }>()

export function clearJwksCache(): undefined {
  jwksCache.clear()
}

async function fetchKeys(uri: string, fetcher: Fetcher): Promise<{ ok: true; keys: JsonObject[] } | OidcFailure> {
  const result = await fetchCapped(fetcher, uri, { headers: { Accept: 'application/json' } })
  if (!result.ok) {
    if (result.reason === 'too_large') return failure('jwks_invalid', 'key set too large')
    if (result.reason === 'invalid_url') return failure('jwks_invalid', 'jwks_uri is not a plain http(s) URL')
    return failure('jwks_unreachable', result.reason === 'redirect' ? `redirect ${result.detail}` : result.detail)
  }
  if (result.status < 200 || result.status >= 300) return failure('jwks_unreachable', `HTTP ${result.status}`)
  const body = parseJson(result.text)
  const list = body !== undefined && isJsonObject(body) ? body.keys : undefined
  if (!Array.isArray(list)) return failure('jwks_invalid', 'keys array missing')
  const keys: JsonObject[] = []
  for (const entry of list) if (isJsonObject(entry)) keys.push(entry)
  jwksCache.set(uri, { at: Date.now(), keys })
  return { ok: true, keys }
}

export async function loadKeys(
  uri: string,
  fetcher: Fetcher,
  force: boolean,
): Promise<{ ok: true; keys: JsonObject[]; fresh: boolean } | OidcFailure> {
  const cached = jwksCache.get(uri)
  if (!force && cached && Date.now() - cached.at < CACHE_MS) return { ok: true, keys: cached.keys, fresh: false }
  const fetched = await fetchKeys(uri, fetcher)
  return fetched.ok ? { ok: true, keys: fetched.keys, fresh: true } : fetched
}

export function isSigningRsa(key: JsonObject): boolean {
  return key.kty === 'RSA' && (key.use === undefined || key.use === 'sig')
}

/** The key a token names by `kid`, or the only signing key when the token names none. */
export function pickKey(keys: JsonObject[], kid: Json | undefined): JsonObject | null {
  if (typeof kid === 'string') return keys.find((key) => isSigningRsa(key) && key.kid === kid) ?? null
  const candidates = keys.filter(isSigningRsa)
  return candidates.length === 1 ? (candidates[0] ?? null) : null
}

/** Bit length of a base64url RSA modulus; 0 when it cannot be decoded. */
export function modulusBits(modulus: string): number {
  const bytes = base64UrlDecode(modulus)
  if (!bytes) return 0
  const first = bytes.findIndex((byte) => byte !== 0)
  const lead = first < 0 ? 0 : (bytes[first] ?? 0)
  return first < 0 ? 0 : (bytes.length - first - 1) * 8 + (32 - Math.clz32(lead))
}

export async function countSigningKeys(
  jwksUri: string,
  fetcher: Fetcher,
): Promise<{ ok: true; count: number } | OidcFailure> {
  const loaded = await loadKeys(jwksUri, fetcher, true)
  if (!loaded.ok) return loaded
  return { ok: true, count: loaded.keys.filter(isSigningRsa).length }
}
