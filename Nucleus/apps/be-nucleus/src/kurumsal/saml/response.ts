// SAML Response validation: structure, signatures, then every claim read from
// the one verified Assertion. Replay (InResponseTo against our request) is the caller's check.
import { attr, children, descendants, firstChild, textOf } from './dom'
import { instantSeconds, readAttributes } from './assertionData'
import { verifyEnvelopedSignature } from './signature'
import { fail, type IdpMetadata, NS, type SamlAssertion, type SamlFailure } from './types'
import { parseXml, type XmlElement } from './xml'

const SUCCESS = 'urn:oasis:names:tc:SAML:2.0:status:Success'
const BEARER = 'urn:oasis:names:tc:SAML:2.0:cm:bearer'
const MAX_BYTES = 256 * 1024

export type ReadResponseInput = {
  samlResponseBase64: string
  idp: IdpMetadata
  spEntityId: string
  acsUrl: string
  /** Epoch seconds. */
  now: number
  clockSkewSeconds?: number
}

function decodeBody(base64: string): string | SamlFailure {
  const clean = base64.replace(/\s+/g, '')
  if (clean === '' || !/^[A-Za-z0-9+/]*={0,2}$/.test(clean)) return fail('saml_xml', 'response is not base64')
  if (Math.floor((clean.length * 3) / 4) > MAX_BYTES + 3) return fail('saml_xml', 'response too large')
  const bytes = Buffer.from(clean, 'base64')
  if (bytes.length > MAX_BYTES) return fail('saml_xml', 'response too large')
  return bytes.toString('utf8')
}

function checkStructure(root: XmlElement): XmlElement | SamlFailure {
  if (root.local !== 'Response' || root.ns !== NS.protocol) return fail('saml_structure', 'root is not a SAML Response')
  const status = firstChild(root, NS.protocol, 'Status')
  const code = status === undefined ? undefined : firstChild(status, NS.protocol, 'StatusCode')
  if (code === undefined || attr(code, 'Value') !== SUCCESS) return fail('saml_status', 'status is not Success')
  const all = descendants(root)
  if (all.some((e) => e.local === 'EncryptedAssertion')) return fail('saml_encrypted', 'encrypted assertions are not supported')
  const assertions = all.filter((e) => e.local === 'Assertion')
  const direct = children(root, NS.assertion, 'Assertion')
  const assertion = direct[0]
  if (assertions.length !== 1 || direct.length !== 1 || assertion === undefined) {
    return fail('saml_structure', 'exactly one direct Assertion required')
  }
  const signatures = all.filter((e) => e.local === 'Signature')
  if (signatures.some((s) => s.parent !== root && s.parent !== assertion)) return fail('saml_signature', 'signature in unexpected place')
  return assertion
}

function checkSignatures(root: XmlElement, assertion: XmlElement, certificates: string[]): SamlFailure | undefined {
  const signed = [root, assertion].filter((e) => descendants(e).some((d) => d.local === 'Signature' && d.parent === e))
  if (signed.length === 0) return fail('saml_signature_missing', 'neither Response nor Assertion is signed')
  for (const element of signed) {
    const result = verifyEnvelopedSignature(element, root, certificates)
    if (!result.ok) return result
  }
  return undefined
}

function issuerOf(element: XmlElement): string | undefined {
  const issuer = firstChild(element, NS.assertion, 'Issuer')
  return issuer === undefined ? undefined : textOf(issuer).trim()
}

type Window = { notOnOrAfter: number }

function checkConditions(assertion: XmlElement, input: ReadResponseInput): Window | SamlFailure {
  const skew = input.clockSkewSeconds ?? 120
  const conditions = firstChild(assertion, NS.assertion, 'Conditions')
  if (conditions === undefined) return fail('saml_time', 'Conditions missing')
  const from = instantSeconds(attr(conditions, 'NotBefore'))
  const until = instantSeconds(attr(conditions, 'NotOnOrAfter'))
  if (from === undefined || until === undefined) return fail('saml_time', 'validity window missing')
  if (input.now + skew < from) return fail('saml_time', 'assertion not valid yet')
  if (input.now - skew >= until) return fail('saml_time', 'assertion expired')
  const restrictions = children(conditions, NS.assertion, 'AudienceRestriction')
  const audienceOk = restrictions.length > 0 && restrictions.every((r) => children(r, NS.assertion, 'Audience').some((a) => textOf(a).trim() === input.spEntityId))
  if (!audienceOk) return fail('saml_audience', 'audience does not include this service provider')
  return { notOnOrAfter: until }
}

function checkSubject(assertion: XmlElement, input: ReadResponseInput): { data: XmlElement; nameId: XmlElement; until: number } | SamlFailure {
  const subject = firstChild(assertion, NS.assertion, 'Subject')
  const nameId = subject === undefined ? undefined : firstChild(subject, NS.assertion, 'NameID')
  if (subject === undefined || nameId === undefined || textOf(nameId).trim() === '') return fail('saml_subject', 'NameID missing')
  const skew = input.clockSkewSeconds ?? 120
  for (const confirmation of children(subject, NS.assertion, 'SubjectConfirmation')) {
    const data = firstChild(confirmation, NS.assertion, 'SubjectConfirmationData')
    if (attr(confirmation, 'Method') !== BEARER || data === undefined) continue
    const until = instantSeconds(attr(data, 'NotOnOrAfter'))
    if (attr(data, 'Recipient') === input.acsUrl && until !== undefined && input.now - skew < until) return { data, nameId, until }
  }
  return fail('saml_subject', 'no valid bearer confirmation for this endpoint')
}

export async function readSamlResponse(input: ReadResponseInput): Promise<{ ok: true; assertion: SamlAssertion } | SamlFailure> {
  const body = decodeBody(input.samlResponseBase64)
  if (typeof body !== 'string') return body
  const parsed = parseXml(body)
  if (!parsed.ok) return parsed
  const root = parsed.root
  const assertion = checkStructure(root)
  if ('ok' in assertion) return assertion
  const signatureFailure = checkSignatures(root, assertion, input.idp.certificates)
  if (signatureFailure !== undefined) return signatureFailure
  const responseIssuer = issuerOf(root)
  if (issuerOf(assertion) !== input.idp.entityId || (responseIssuer !== undefined && responseIssuer !== input.idp.entityId)) {
    return fail('saml_issuer', 'issuer does not match the identity provider')
  }
  const destination = attr(root, 'Destination')
  if (destination !== undefined && destination !== input.acsUrl) return fail('saml_destination', 'destination does not match')
  const window = checkConditions(assertion, input)
  if ('ok' in window) return window
  const subject = checkSubject(assertion, input)
  if ('ok' in subject) return subject
  const inResponseTo = attr(root, 'InResponseTo') ?? ''
  if (inResponseTo === '' || inResponseTo !== attr(subject.data, 'InResponseTo')) {
    return fail('saml_in_response_to', 'InResponseTo missing or inconsistent')
  }
  const authn = firstChild(assertion, NS.assertion, 'AuthnStatement')
  return {
    ok: true,
    assertion: {
      assertionId: attr(assertion, 'ID') ?? '',
      nameId: textOf(subject.nameId).trim(),
      nameIdFormat: attr(subject.nameId, 'Format') ?? 'urn:oasis:names:tc:SAML:1.1:nameid-format:unspecified',
      attributes: readAttributes(assertion),
      inResponseTo,
      notOnOrAfter: Math.min(window.notOnOrAfter, subject.until),
      sessionIndex: authn === undefined ? '' : (attr(authn, 'SessionIndex') ?? ''),
    },
  }
}
