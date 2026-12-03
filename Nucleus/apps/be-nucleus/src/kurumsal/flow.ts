import { ID_COOKIE_MAX_LENGTH, FLOW_COOKIE, clearFlowCookie, cookieOf, setFlowCookie, setIdCookie } from './cookies'
import { carriesNationalId, attributesFromClaims } from './claimRules'
import { type FlowDeps, idpErrorCode, loginError, parseFlowState, redirectWith, refuse, warnFailure } from './flowKit'
import { handOver } from './handoff'
import { identityFrom, subjectNamespace } from './identity'
import { openNucleusRound } from './nucleusRound'
import { resolveEndpoints } from './oidc/discovery'
import { authorizeUrl, exchangeCode } from './oidc/idp'
import { verifyIdToken } from './oidc/jwt'
import { codeChallenge, randomToken } from './oidc/pkce'
import type { Endpoints, JsonObject } from './oidc/types'
import { resolveActive } from './profile'
import { startSaml } from './samlFlow'
import { ensureAccount } from './provision'
import { readKurumsalSettings } from './secretsRead'
import { BROKER_SECRET_LABEL, FLOW_LABEL, ID_LABEL, derivedSecret, open, seal, sameText } from './seal'
import type { ProfileSettings } from './settings'

/**
 * The browser-facing half of the corporate OIDC sign-in: `GET /auth/kurumsal/start` and `/callback`
 * (the start also begins a SAML sign-in when the active profile uses it, samlFlow.ts).
 * Plain functions over injected dependencies, so the tests need no server and no database.
 */

export const defaultFlowDeps = (): FlowDeps => ({
  readSettings: () => readKurumsalSettings(),
  fetcher: (input, init) => fetch(input, init),
  env: process.env,
  now: () => Math.floor(Date.now() / 1000),
  ensure: (input) => ensureAccount(input),
})

const ID_TTL_SECONDS = 30 * 24 * 60 * 60

const resolveFor = (profile: ProfileSettings, deps: FlowDeps) =>
  resolveEndpoints(
    {
      issuer: profile.issuer,
      overrides: { authorizationUrl: profile.authorizationUrl, tokenUrl: profile.tokenUrl, jwksUrl: profile.jwksUrl },
    },
    deps.fetcher,
  )

/** Step 1: ask nucleus for its OAuth state, then send the browser to the IdP (or to the SAML IdP). */
export async function startKurumsal(_request: Request, deps: FlowDeps = defaultFlowDeps()): Promise<Response> {
  const settings = await deps.readSettings()
  const resolved = resolveActive(settings)
  const flowSecret = derivedSecret(deps.env, FLOW_LABEL)
  if (!resolved.ok || !flowSecret || !derivedSecret(deps.env, BROKER_SECRET_LABEL)) {
    return redirectWith(loginError('kurumsal_not_configured'), [])
  }
  const { profile } = resolved
  if (profile.method === 'saml') return startSaml(profile, flowSecret, deps)

  const found = await resolveFor(profile, deps)
  if (!found.ok) return refuse('kurumsal_discovery', `${found.code}: ${found.detail}`)
  const round = await openNucleusRound(deps, derivedSecret(deps.env, BROKER_SECRET_LABEL) ?? '')
  if ('status' in round) return refuse('kurumsal_server', `nucleus answered ${round.status} to the OAuth start`)

  const state = randomToken()
  const nonce = randomToken()
  const verifier = randomToken(48)
  const flow = { kind: 'oidc', profile: profile.id, state, nonce, verifier, nucleusState: round.state }
  const sealed = await seal(JSON.stringify(flow), flowSecret, 600, deps.now())
  const target = authorizeUrl({
    authorizationEndpoint: found.endpoints.authorizationEndpoint,
    clientId: profile.clientId,
    redirectUri: profile.redirectUri,
    scopes: profile.scopes,
    state,
    nonce,
    codeChallenge: await codeChallenge(verifier),
  })
  return redirectWith(target, [...round.cookies, setFlowCookie(sealed, profile.redirectUri)])
}

const subjectOf = (claims: JsonObject): string => (typeof claims.sub === 'string' ? claims.sub : '')

/** Only a claim that really says "verified" counts when the e-mail itself is the matching claim. */
function verifiedFlag(claims: JsonObject, profile: ProfileSettings): boolean | null {
  if (profile.matchClaim.toLowerCase() !== 'email') return null
  const flag = claims.email_verified
  return flag === true || flag === 'true'
}

/** Step 2: the IdP sent the browser back with a code. Verify everything, then hand nucleus a sealed one-shot code. */
export async function callbackKurumsal(request: Request, deps: FlowDeps = defaultFlowDeps()): Promise<Response> {
  const settings = await deps.readSettings()
  const resolved = resolveActive(settings)
  const address = resolved.ok ? resolved.profile.redirectUri : ''
  const params = new URL(request.url).searchParams
  if (params.has('error')) {
    return refuse('kurumsal_idp_error', `the IdP answered with the code "${idpErrorCode(params.get('error'))}"`, address)
  }
  const flowSecret = derivedSecret(deps.env, FLOW_LABEL)
  const idSecret = derivedSecret(deps.env, ID_LABEL)
  const now = deps.now()
  const cookie = cookieOf(request, FLOW_COOKIE)
  const opened = cookie && flowSecret ? await open(cookie, flowSecret, now) : null
  const flow = opened ? parseFlowState(opened) : null
  const code = params.get('code')
  const returned = params.get('state')
  if (flow?.kind !== 'oidc' || !code || !returned || !sameText(flow.state, returned)) {
    return refuse('kurumsal_state', 'the flow cookie is missing, expired or does not match the state', address)
  }
  if (!resolved.ok || !idSecret || resolved.profile.method !== 'oidc' || resolved.profile.id !== flow.profile) {
    return refuse('kurumsal_not_configured', 'settings are incomplete or changed during the sign-in', address)
  }
  const { profile } = resolved

  const found = await resolveFor(profile, deps)
  if (!found.ok) return refuse('kurumsal_discovery', `${found.code}: ${found.detail}`, address)
  const endpoints: Endpoints = found.endpoints
  const exchanged = await exchangeCode(
    {
      tokenEndpoint: endpoints.tokenEndpoint,
      clientId: profile.clientId,
      clientSecret: profile.clientSecret,
      redirectUri: profile.redirectUri,
      code,
      codeVerifier: flow.verifier,
    },
    deps.fetcher,
  )
  if (!exchanged.ok) return refuse('kurumsal_token', `${exchanged.code}: ${exchanged.detail}`, address)

  const verified = await verifyIdToken(
    { idToken: exchanged.idToken, jwksUri: endpoints.jwksUri, issuer: endpoints.issuer, audience: profile.clientId, nonce: flow.nonce, now },
    deps.fetcher,
  )
  if (!verified.ok) return refuse('kurumsal_id_token', `${verified.code}: ${verified.detail}`, address)

  const claims = verified.claims
  const identity = identityFrom(
    {
      subject: subjectOf(claims),
      namespace: subjectNamespace(profile, endpoints.issuer),
      attributes: attributesFromClaims(claims),
      emailVerified: verifiedFlag(claims, profile),
    },
    profile,
  )
  if (!identity.ok) return refuse(identity.code, 'the claims do not give a usable identity', address)

  const cookies = [clearFlowCookie(address)]
  if (carriesNationalId(claims)) {
    warnFailure('kurumsal_id_cookie', 'the token carries a national identity claim; it is not kept and sign-out stays local')
  } else {
    const sealedId = await seal(exchanged.idToken, idSecret, ID_TTL_SECONDS, now)
    if (sealedId.length <= ID_COOKIE_MAX_LENGTH) cookies.push(setIdCookie(sealedId, address))
    else warnFailure('kurumsal_id_cookie', 'the sealed id_token is too long for a cookie; sign-out stays local')
  }
  return handOver({ identity: identity.identity, profile, nucleusState: flow.nucleusState, deps, cookies })
}
