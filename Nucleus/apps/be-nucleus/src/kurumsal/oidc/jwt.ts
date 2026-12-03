// RS256/384/512 id_token verification. WebCrypto only; keys come from jwks.ts.
import { isSigningRsa, loadKeys, MIN_RSA_BITS, modulusBits, pickKey } from './jwks'
import { base64UrlDecode } from './pkce'
import { failure, type Fetcher, isJsonObject, type JsonObject, type OidcFailure, parseJson } from './types'

export { clearJwksCache, countSigningKeys } from './jwks'

export type VerifyInput = {
  idToken: string
  jwksUri: string
  issuer: string
  audience: string
  nonce: string
  /** Epoch seconds. */
  now: number
  clockSkewSeconds?: number
}

const HASHES: { [alg: string]: string } = { RS256: 'SHA-256', RS384: 'SHA-384', RS512: 'SHA-512' }

function decodePart(part: string): JsonObject | null {
  const bytes = base64UrlDecode(part)
  if (!bytes) return null
  const parsed = parseJson(new TextDecoder().decode(bytes))
  return parsed !== undefined && isJsonObject(parsed) ? parsed : null
}

function stripSlashes(value: string): string {
  return value.replace(/\/+$/, '')
}

function checkClaims(claims: JsonObject, input: VerifyInput): OidcFailure | null {
  const skew = input.clockSkewSeconds ?? 120
  if (typeof claims.iss !== 'string' || stripSlashes(claims.iss) !== stripSlashes(input.issuer)) {
    return failure('id_token_issuer', 'issuer mismatch')
  }
  const aud = claims.aud
  const audOk =
    typeof aud === 'string'
      ? aud === input.audience
      : Array.isArray(aud) && aud.includes(input.audience) && (aud.length === 1 || claims.azp === input.audience)
  if (!audOk) return failure('id_token_audience', 'audience mismatch')
  const { exp, iat, nbf } = claims
  if (typeof exp !== 'number' || !Number.isFinite(exp) || exp + skew <= input.now) {
    return failure('id_token_expired', 'token expired or exp missing')
  }
  if (iat !== undefined && (typeof iat !== 'number' || iat - skew > input.now)) {
    return failure('id_token_expired', 'iat is in the future')
  }
  if (nbf !== undefined && (typeof nbf !== 'number' || !Number.isFinite(nbf) || nbf > input.now + skew)) {
    return failure('id_token_expired', 'not yet valid')
  }
  if (typeof claims.nonce !== 'string' || claims.nonce !== input.nonce) return failure('id_token_nonce', 'nonce mismatch')
  return null
}

export async function verifyIdToken(
  input: VerifyInput,
  fetcher: Fetcher,
): Promise<{ ok: true; claims: JsonObject } | OidcFailure> {
  const parts = input.idToken.split('.')
  const [headerPart, payloadPart, signaturePart] = parts
  if (parts.length !== 3 || !headerPart || !payloadPart || !signaturePart) {
    return failure('id_token_malformed', 'expected three parts')
  }
  const header = decodePart(headerPart)
  const claims = decodePart(payloadPart)
  const signature = base64UrlDecode(signaturePart)
  if (!header || !claims || !signature) return failure('id_token_malformed', 'undecodable part')

  const alg = typeof header.alg === 'string' ? header.alg : ''
  const hash = HASHES[alg]
  if (!hash) return failure('id_token_alg', 'unsupported algorithm')

  let loaded = await loadKeys(input.jwksUri, fetcher, false)
  if (!loaded.ok) return loaded
  let key = pickKey(loaded.keys, header.kid)
  if (!key && typeof header.kid === 'string' && !loaded.fresh) {
    loaded = await loadKeys(input.jwksUri, fetcher, true)
    if (!loaded.ok) return loaded
    key = pickKey(loaded.keys, header.kid)
  }
  if (!key || !isSigningRsa(key) || typeof key.n !== 'string' || typeof key.e !== 'string') {
    return failure('id_token_key', 'no matching signing key')
  }
  if (key.alg !== undefined && key.alg !== alg) return failure('id_token_alg', 'key algorithm differs from token')
  if (modulusBits(key.n) < MIN_RSA_BITS) return failure('id_token_key', 'key too short')

  let valid = false
  try {
    const cryptoKey = await crypto.subtle.importKey(
      'jwk',
      { kty: 'RSA', n: key.n, e: key.e, ext: true },
      { name: 'RSASSA-PKCS1-v1_5', hash },
      false,
      ['verify'],
    )
    valid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      cryptoKey,
      signature,
      new TextEncoder().encode(`${headerPart}.${payloadPart}`),
    )
  } catch (error) {
    return failure('id_token_key', `key import failed: ${error instanceof Error ? error.name : 'Error'}`)
  }
  if (!valid) return failure('id_token_signature', 'signature does not verify')

  const claimFailure = checkClaims(claims, input)
  return claimFailure ?? { ok: true, claims }
}
