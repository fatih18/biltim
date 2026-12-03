import type { Env } from '../serverOptions'
import type { Fetcher } from './oidc/types'
import type { ProvisionResult } from './provision'
import { type KurumsalSettings, type ProfileId, isProfileId } from './settings'
import { clearFlowCookie } from './cookies'

/** What the browser-facing handlers need; tests hand in fakes, the server takes the defaults. */
export type FlowDeps = {
  readSettings: () => Promise<KurumsalSettings>
  fetcher: Fetcher
  env: Env
  /** Epoch seconds, the unit `seal`, `open` and `verifyIdToken` all take. */
  now: () => number
  /** External mode: opens the account on the first sign-in. */
  ensure: (input: { email: string; name: string; defaultRole: string }) => Promise<ProvisionResult>
}

/** What the sealed flow cookie carries between the start and the way back. */
export type OidcFlow = { kind: 'oidc'; profile: ProfileId; state: string; nonce: string; verifier: string; nucleusState: string }
export type SamlFlow = { kind: 'saml'; profile: ProfileId; requestId: string; relay: string; nucleusState: string }
export type FlowState = OidcFlow | SamlFlow

/** The login page shows the reason from `?error=`, the same place nucleus sends its own OAuth errors. */
export const loginError = (code: string): string => `/login?error=${code}`

/** A redirect carrying any number of Set-Cookie headers (a plain headers object holds one). */
export function redirectWith(location: string, cookies: string[], status = 302): Response {
  const headers = new Headers({ Location: location })
  for (const cookie of cookies) headers.append('Set-Cookie', cookie)
  return new Response(null, { status, headers })
}

/** The one log line of a failure: the code and a detail that is safe by construction, never a token, code or claim. */
export function warnFailure(code: string, detail: string): void {
  console.warn(`[kurumsal] ${code}: ${detail}`)
}

/** A failed step: log the safe detail, drop the flow cookie, send the browser back to the login page. */
export function refuse(code: string, detail: string, address = '', extraCookies: string[] = []): Response {
  warnFailure(code, detail)
  return redirectWith(loginError(code), [clearFlowCookie(address), ...extraCookies])
}

/** The error codes an IdP may send back (RFC 6749 and OIDC core); anything else is never echoed. */
const IDP_ERRORS = [
  'access_denied',
  'invalid_request',
  'unauthorized_client',
  'unsupported_response_type',
  'invalid_scope',
  'server_error',
  'temporarily_unavailable',
  'interaction_required',
  'login_required',
  'consent_required',
  'account_selection_required',
]

/** The IdP's `error` parameter is attacker-reachable text: only a known code is logged, the rest is "unrecognized". */
export const idpErrorCode = (value: string | null): string => IDP_ERRORS.find((code) => code === value) ?? 'unrecognized'

const text = (value: string | null | undefined): string => value ?? ''

type Loose = { [key: string]: string | undefined }

/** The sealed flow payload, or null when it is anything else. */
export function parseFlowState(json: string): FlowState | null {
  try {
    const parsed: Loose = JSON.parse(json)
    const profile = text(parsed.profile)
    const nucleusState = text(parsed.nucleusState)
    if (!isProfileId(profile) || nucleusState === '') return null
    if (parsed.kind === 'oidc') {
      const { state, nonce, verifier } = parsed
      if (!state || !nonce || !verifier) return null
      return { kind: 'oidc', profile, state, nonce, verifier, nucleusState }
    }
    if (parsed.kind === 'saml') {
      const { requestId } = parsed
      if (!requestId) return null
      return { kind: 'saml', profile, requestId, relay: text(parsed.relay), nucleusState }
    }
    return null
  } catch {
    return null
  }
}
