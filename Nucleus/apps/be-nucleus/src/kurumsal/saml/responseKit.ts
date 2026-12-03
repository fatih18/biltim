// Shared helpers for the response tests. No bun:test imports.
import { readSamlResponse } from './response'
import { ACS, buildResponse, encodeResponse, ISSUER, type Mode, NOW, PARAMS, type Params, SP } from './testDocs'
import type { TestKey } from './testKit'
import type { IdpMetadata } from './types'

export function idpFor(key: TestKey): IdpMetadata {
  return { entityId: ISSUER, ssoRedirectUrl: 'https://idp.test/sso', certificates: [key.certificate] }
}

export async function readXml(key: TestKey, xml: string, extra: { clockSkewSeconds?: number } = {}) {
  return readSamlResponse({ samlResponseBase64: encodeResponse(xml), idp: idpFor(key), spEntityId: SP, acsUrl: ACS, now: NOW, ...extra })
}

export async function readBuilt(key: TestKey, p: Partial<Params> = {}, mode: Mode = 'both', extra: { clockSkewSeconds?: number } = {}) {
  return readXml(key, await buildResponse(key, { ...PARAMS, ...p }, mode), extra)
}

export function codeOf(result: { ok: boolean; code?: string }): string {
  return result.ok ? 'ok' : (result.code ?? '')
}
