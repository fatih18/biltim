// Shared fixtures for the kurumsal tests: a fake nucleus next to the in-memory IdP. No bun:test imports.
import { FLOW_COOKIE, cookieOf } from './cookies'
import { startKurumsal } from './flow'
import { type FlowDeps, type OidcFlow, parseFlowState } from './flowKit'
import { clearOidcCache } from './oidc/discovery'
import { clearJwksCache } from './oidc/jwt'
import { type TestIdp, makeTestIdp } from './oidc/testKit'
import type { JsonObject } from './oidc/types'
import { clearReplayStores } from './replay'
import { FLOW_LABEL, derivedSecret, open } from './seal'
import { type KurumsalSettings, type ProfileSettings, settingsFrom } from './settings'

export const ENV = { SESSION_TOKEN_SECRET: 'test-session-secret-value', PORT: '1001' }
export const LOOPBACK = 'http://127.0.0.1:1001'
export const NOW = 1_900_000_000

export function resetCaches(): void {
  clearOidcCache()
  clearJwksCache()
  clearReplayStores()
}

let counter = 0
/** An IdP on an issuer of its own, so the discovery and key caches never mix two tests. */
export const freshIdp = (issuer?: string): Promise<TestIdp> =>
  makeTestIdp({ issuer: issuer ?? `https://idp${++counter}.test/realms/kurum` })

export type SettingsOverrides = { enabled?: boolean; profile?: Partial<ProfileSettings> }

/** The test environment active and complete for this IdP; every other field is the screen's default. */
export function settingsFor(idp: TestIdp, overrides: SettingsOverrides = {}): KurumsalSettings {
  const base = settingsFrom(
    new Map([['enabled', String(overrides.enabled ?? true)], ['activeProfile', 'test']]),
    new Map([
      [
        'test',
        new Map([
          ['issuer', idp.issuer],
          ['clientId', idp.clientId],
          ['clientSecret', idp.clientSecret],
          ['redirectUri', 'http://5s.test/auth/kurumsal/callback'],
          ['logoutUrl', idp.logoutUrl],
        ]),
      ],
    ]),
  )
  return { ...base, profiles: { ...base.profiles, test: { ...base.profiles.test, ...overrides.profile } } }
}

export type Seen = { nucleusHeaders: Headers[]; ensured: { email: string; name: string; defaultRole: string }[] }

/** The IdP's fetcher plus a nucleus that answers the broker's OAuth start the way the real one does. */
export function depsFor(idp: TestIdp, options: { settings?: SettingsOverrides; nucleus?: 'ok' | 'missing'; ensure?: 'created' | 'exists' | 'failed' | 'privileged' } = {}) {
  const seen: Seen = { nucleusHeaders: [], ensured: [] }
  const deps: FlowDeps = {
    readSettings: async () => settingsFor(idp, options.settings),
    env: ENV,
    now: () => NOW,
    ensure: async (input) => {
      seen.ensured.push(input)
      return options.ensure ?? 'created'
    },
    fetcher: async (input, init) => {
      if (input !== `${LOOPBACK}/auth/oauth/custom`) return idp.fetcher(input, init)
      seen.nucleusHeaders.push(new Headers(init?.headers))
      if (options.nucleus === 'missing') return new Response('not found', { status: 404 })
      const headers = new Headers({ Location: `${LOOPBACK}/auth/oauth/custom/authorize?state=NUC&client_id=x` })
      headers.append('Set-Cookie', 'oauth_state=NUC; Path=/; HttpOnly')
      return new Response(null, { status: 302, headers })
    },
  }
  return { deps, seen }
}

export const get = (path: string, cookie?: string): Request =>
  new Request(`http://5s.test${path}`, cookie ? { headers: { cookie } } : undefined)

export const cookiePair = (setCookie: string): string => setCookie.split(';')[0] ?? ''

const emptyFlow: OidcFlow = { kind: 'oidc', profile: 'test', state: '', nonce: '', verifier: '', nucleusState: '' }

/** Runs step 1 and hands back what the IdP and the browser would hold afterwards. */
export async function beginFlow(deps: FlowDeps): Promise<{ flow: OidcFlow; cookie: string; response: Response }> {
  const response = await startKurumsal(get('/auth/kurumsal/start'), deps)
  const set = response.headers.getSetCookie().find((c) => c.startsWith(`${FLOW_COOKIE}=`)) ?? ''
  const cookie = cookiePair(set)
  const value = cookieOf(get('/', cookie), FLOW_COOKIE) ?? ''
  const opened = await open(value, derivedSecret(ENV, FLOW_LABEL) ?? '', NOW)
  const parsed = opened ? parseFlowState(opened) : null
  return { flow: parsed?.kind === 'oidc' ? parsed : emptyFlow, cookie, response }
}

export function claimsFor(idp: TestIdp, flow: { nonce: string }, extra: JsonObject = {}): JsonObject {
  return {
    iss: idp.issuer,
    aud: idp.clientId,
    sub: 'user-1',
    email: 'Ayse@Firma.test',
    email_verified: true,
    given_name: 'Ayse',
    family_name: 'Kaya',
    nonce: flow.nonce,
    iat: NOW - 10,
    exp: NOW + 300,
    ...extra,
  }
}
