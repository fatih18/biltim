import { PENDING_COOKIE, FLOW_COOKIE, clearFlowCookie, clearPendingCookie, cookieOf, setFlowCookie, setPendingCookie } from './cookies'
import { type FlowDeps, parseFlowState, redirectWith, refuse } from './flowKit'
import { handOver } from './handoff'
import { identityFrom, subjectNamespace } from './identity'
import { openNucleusRound } from './nucleusRound'
import { randomToken } from './oidc/pkce'
import { resolveActive, returnAddress } from './profile'
import { claimOnce, spentAssertions, spentRequests } from './replay'
import { BROKER_SECRET_LABEL, FLOW_LABEL, derivedSecret, open, sameText, seal } from './seal'
import { buildAuthnRequest, newRequestId, redirectBindingUrl } from './saml/authnRequest'
import { parseIdpMetadata } from './saml/metadata'
import { readSamlResponse } from './saml/response'
import type { IdpMetadata } from './saml/types'
import type { ProfileSettings } from './settings'

/**
 * The SAML 2.0 half of the corporate sign-in. Three browser-facing steps:
 *  1. start (flow.ts dispatches here): a Redirect-binding AuthnRequest, our request ID in the flow cookie;
 *  2. `POST /auth/kurumsal/saml/acs`: a cross-site POST, so the Lax flow cookie is NOT sent. It validates the
 *     response completely (signature, issuer, audience, window, recipient) and spends the assertion ID, then
 *     seals the identity into a short cookie and answers 303 to the finish step;
 *  3. `GET /auth/kurumsal/saml/finish`: a same-site GET with both cookies. Matches InResponseTo against the
 *     request we made (single use), then hands the identity to nucleus.
 */

const PENDING_TTL_SECONDS = 120
const FLOW_TTL_SECONDS = 600
const SKEW_SECONDS = 120
export const FINISH_PATH = '/auth/kurumsal/saml/finish'

function idpOf(profile: ProfileSettings): { ok: true; idp: IdpMetadata } | { ok: false } {
  const parsed = parseIdpMetadata(profile.samlIdpMetadata)
  return parsed.ok ? { ok: true, idp: parsed.idp } : { ok: false }
}

export async function startSaml(profile: ProfileSettings, flowSecret: string, deps: FlowDeps): Promise<Response> {
  const idp = idpOf(profile)
  if (!idp.ok) return refuse('kurumsal_saml_metadata', 'the stored IdP metadata cannot be read')
  const round = await openNucleusRound(deps, derivedSecret(deps.env, BROKER_SECRET_LABEL) ?? '')
  if ('status' in round) return refuse('kurumsal_server', `nucleus answered ${round.status} to the OAuth start`)

  const requestId = newRequestId()
  const relay = randomToken(16)
  const now = deps.now()
  const requestXml = buildAuthnRequest({
    id: requestId,
    issueInstant: new Date(now * 1000).toISOString().replace(/\.\d{3}Z$/, 'Z'),
    destination: idp.idp.ssoRedirectUrl,
    acsUrl: profile.samlAcsUrl,
    spEntityId: profile.samlEntityId,
  })
  const flow = { kind: 'saml', profile: profile.id, requestId, relay, nucleusState: round.state }
  const sealed = await seal(JSON.stringify(flow), flowSecret, FLOW_TTL_SECONDS, now)
  const target = redirectBindingUrl({ ssoUrl: idp.idp.ssoRedirectUrl, requestXml, relayState: relay })
  return redirectWith(target, [...round.cookies, setFlowCookie(sealed, returnAddress(profile))])
}

export type AcsForm = { SAMLResponse?: string; RelayState?: string }

/** Step 2: validate everything the response itself can prove, spend the assertion, seal the identity. */
export async function acsKurumsal(form: AcsForm | undefined, deps: FlowDeps): Promise<Response> {
  const settings = await deps.readSettings()
  const resolved = resolveActive(settings)
  const flowSecret = derivedSecret(deps.env, FLOW_LABEL)
  if (!resolved.ok || resolved.profile.method !== 'saml' || !flowSecret) {
    return refuse('kurumsal_not_configured', 'settings are incomplete or the active method is not SAML')
  }
  const { profile } = resolved
  const address = returnAddress(profile)
  const idp = idpOf(profile)
  if (!idp.ok) return refuse('kurumsal_saml_metadata', 'the stored IdP metadata cannot be read', address)
  const now = deps.now()
  const response = await readSamlResponse({
    samlResponseBase64: form?.SAMLResponse ?? '',
    idp: idp.idp,
    spEntityId: profile.samlEntityId,
    acsUrl: profile.samlAcsUrl,
    now,
    clockSkewSeconds: SKEW_SECONDS,
  })
  if (!response.ok) return refuse('kurumsal_saml', `${response.code}: ${response.detail}`, address)

  const { assertion } = response
  const spent = assertion.assertionId !== '' && claimOnce(spentAssertions, `${profile.id}|${assertion.assertionId}`, assertion.notOnOrAfter + SKEW_SECONDS, now)
  if (!spent) return refuse('kurumsal_saml_replay', 'the assertion has no ID or was already used', address)

  const identity = identityFrom(
    {
      subject: assertion.nameId,
      namespace: subjectNamespace(profile, idp.idp.entityId),
      // NameID last: an attribute of that name must never stand in for the real one.
      attributes: { ...assertion.attributes, NameID: [assertion.nameId] },
      emailVerified: null,
    },
    profile,
  )
  if (!identity.ok) return refuse(identity.code, 'the assertion does not give a usable identity', address)

  const pending = { kind: 'saml-pending', profile: profile.id, inResponseTo: assertion.inResponseTo, relay: form?.RelayState ?? '', ...identity.identity }
  const sealed = await seal(JSON.stringify(pending), flowSecret, PENDING_TTL_SECONDS, now)
  return redirectWith(FINISH_PATH, [setPendingCookie(sealed, address)], 303)
}

type Pending = { profile: string; inResponseTo: string; relay: string; sub: string; email: string; name: string }
type Loose = { [key: string]: string | undefined }

function parsePending(json: string | null): Pending | null {
  if (json === null) return null
  try {
    const p: Loose = JSON.parse(json)
    if (p.kind !== 'saml-pending' || !p.profile || !p.inResponseTo || !p.sub || !p.email) return null
    return { profile: p.profile, inResponseTo: p.inResponseTo, relay: p.relay ?? '', sub: p.sub, email: p.email, name: p.name ?? '' }
  } catch {
    return null
  }
}

/** Step 3: the browser is back on our site with both cookies. */
export async function finishKurumsal(request: Request, deps: FlowDeps): Promise<Response> {
  const settings = await deps.readSettings()
  const resolved = resolveActive(settings)
  const address = resolved.ok ? returnAddress(resolved.profile) : ''
  const flowSecret = derivedSecret(deps.env, FLOW_LABEL)
  const now = deps.now()
  const flowCookie = cookieOf(request, FLOW_COOKIE)
  const pendingCookie = cookieOf(request, PENDING_COOKIE)
  const flow = flowCookie && flowSecret ? parseFlowState((await open(flowCookie, flowSecret, now)) ?? '') : null
  const pending = pendingCookie && flowSecret ? parsePending(await open(pendingCookie, flowSecret, now)) : null
  const clearing = [clearPendingCookie(address)]
  if (flow?.kind !== 'saml' || !pending || !sameText(flow.requestId, pending.inResponseTo)) {
    return refuse('kurumsal_state', 'the flow cookie is missing, expired or does not answer this request', address, clearing)
  }
  if (pending.relay !== '' && !sameText(pending.relay, flow.relay)) {
    return refuse('kurumsal_state', 'the relay state does not match', address, clearing)
  }
  if (!resolved.ok || resolved.profile.method !== 'saml' || resolved.profile.id !== flow.profile || pending.profile !== flow.profile) {
    return refuse('kurumsal_not_configured', 'settings are incomplete or changed during the sign-in', address, clearing)
  }
  if (!claimOnce(spentRequests, `${flow.profile}|${flow.requestId}`, now + FLOW_TTL_SECONDS, now)) {
    return refuse('kurumsal_saml_replay', 'the request was already answered', address, clearing)
  }
  const identity = { sub: pending.sub, email: pending.email, name: pending.name }
  return handOver({ identity, profile: resolved.profile, nucleusState: flow.nucleusState, deps, cookies: [clearFlowCookie(address), ...clearing] })
}
