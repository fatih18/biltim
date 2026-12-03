// Shared types for the dependency-free OpenID Connect client.

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json }

export type JsonObject = { [key: string]: Json }

export function isJsonObject(value: Json | undefined): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Parses JSON text; returns undefined when the text is not valid JSON. */
export function parseJson(text: string): Json | undefined {
  try {
    const parsed: Json = JSON.parse(text)
    return parsed
  } catch {
    return undefined
  }
}

export type Fetcher = (input: string, init?: RequestInit) => Promise<Response>

export type Endpoints = {
  issuer: string
  authorizationEndpoint: string
  tokenEndpoint: string
  jwksUri: string
  endSessionEndpoint: string
  mode: 'discovery' | 'manual'
}

export type OidcErrorCode =
  | 'discovery_unreachable'
  | 'discovery_invalid'
  | 'jwks_unreachable'
  | 'jwks_invalid'
  | 'token_exchange_failed'
  | 'token_response_invalid'
  | 'id_token_malformed'
  | 'id_token_alg'
  | 'id_token_key'
  | 'id_token_signature'
  | 'id_token_issuer'
  | 'id_token_audience'
  | 'id_token_expired'
  | 'id_token_nonce'
  | 'logout_failed'

/** `detail` is short English text that is safe to log (status, IdP error code, host). */
export type OidcFailure = { ok: false; code: OidcErrorCode; detail: string }

export function failure(code: OidcErrorCode, detail: string): OidcFailure {
  return { ok: false, code, detail }
}

