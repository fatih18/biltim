// Signed SAML fixtures. Each element is written twice by hand: once in canonical
// form (digested and signed) and once in a deliberately non-canonical document
// form. This file never uses c14n.ts, so the tests keep an independent oracle.
import { digestText, signText, type TestKey } from './testKit'

const A = 'urn:oasis:names:tc:SAML:2.0:assertion'
const P = 'urn:oasis:names:tc:SAML:2.0:protocol'
const D = 'http://www.w3.org/2000/09/xmldsig#'
const EXC = 'http://www.w3.org/2001/10/xml-exc-c14n#'
export const RSA_SHA256 = 'http://www.w3.org/2001/04/xmldsig-more#rsa-sha256'
export const RSA_SHA1 = 'http://www.w3.org/2000/09/xmldsig#rsa-sha1'
const INSTANT = '2026-01-01T00:00:00Z'

export type Params = {
  issuer: string
  audience: string
  recipient: string
  destination?: string
  responseIrt?: string
  subjectIrt?: string
  notBefore: string
  notOnOrAfter: string
  subjectNotOnOrAfter: string
  nameId: string
  assertionId: string
  responseId: string
  status: string
}

export const ACS = 'https://app.test/acs'
export const SP = 'https://app.test/sp'
export const ISSUER = 'https://idp.test/realms/kurum'
/** 2026-01-01T00:30:00Z in epoch seconds. */
export const NOW = Date.parse('2026-01-01T00:30:00Z') / 1000

export const PARAMS: Params = {
  issuer: ISSUER,
  audience: SP,
  recipient: ACS,
  destination: ACS,
  responseIrt: '_req1',
  subjectIrt: '_req1',
  notBefore: INSTANT,
  notOnOrAfter: '2026-01-01T01:00:00Z',
  subjectNotOnOrAfter: '2026-01-01T01:00:00Z',
  nameId: 'user@x.test',
  assertionId: '_a1',
  responseId: '_r1',
  status: 'urn:oasis:names:tc:SAML:2.0:status:Success',
}

export type Mode = 'assertion' | 'response' | 'both'
export type SigOptions = { sigAlg?: string; refUri?: string }
type Attr = [string, string | undefined]
type Ns = [string, string]

function attrs(list: Attr[], doc: boolean): string {
  const q = doc ? "'" : '"'
  return (doc ? [...list].reverse() : list)
    .map(([k, v]) => (v === undefined ? '' : ` ${k}=${q}${v}${q}`))
    .join('')
}

function el(doc: boolean, tag: string, list: Attr[], inner: string, ns: Ns = ['', '']): string {
  const start = `<${tag}${ns[doc ? 1 : 0]}${attrs(list, doc)}${doc ? ' ' : ''}`
  if (inner === '') return doc ? `${start}/>` : `${start}></${tag}>`
  return `${start}>${inner}</${tag}${doc ? ' ' : ''}>`
}

function assertion(p: Params, sig: string, doc: boolean): string {
  const s = (tag: string, list: Attr[], inner: string, ns?: Ns) => el(doc, tag, list, inner, ns)
  const redundant: Ns = ['', ` xmlns:saml='${A}'`]
  const nameId = s('saml:NameID', [['Format', 'urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress']], p.nameId)
  const data = s('saml:SubjectConfirmationData', [['InResponseTo', p.subjectIrt], ['NotOnOrAfter', p.subjectNotOnOrAfter], ['Recipient', p.recipient]], '')
  const confirmation = s('saml:SubjectConfirmation', [['Method', 'urn:oasis:names:tc:SAML:2.0:cm:bearer']], data)
  const audience = s('saml:AudienceRestriction', [], s('saml:Audience', [], p.audience))
  const authn = s('saml:AuthnContext', [], s('saml:AuthnContextClassRef', [], 'urn:oasis:names:tc:SAML:2.0:ac:classes:Password'))
  const mail = s('saml:Attribute', [['FriendlyName', 'mail'], ['Name', 'urn:oid:0.9.2342.19200300.100.1.3']], s('saml:AttributeValue', [], p.nameId))
  const blank = s('saml:Attribute', [['Name', 'blank']], s('saml:AttributeValue', [], ''))
  const body =
    s('saml:Issuer', [], p.issuer) +
    sig +
    s('saml:Subject', [], nameId + confirmation, redundant) +
    s('saml:Conditions', [['NotBefore', p.notBefore], ['NotOnOrAfter', p.notOnOrAfter]], audience) +
    s('saml:AuthnStatement', [['AuthnInstant', INSTANT], ['SessionIndex', 'sess-1']], authn) +
    s('saml:AttributeStatement', [], mail + blank)
  return s('saml:Assertion', [['ID', p.assertionId], ['IssueInstant', INSTANT], ['Version', '2.0']], body, [` xmlns:saml="${A}"`, ''])
}

function response(p: Params, inner: string, sig: string, doc: boolean): string {
  const s = (tag: string, list: Attr[], body: string, ns?: Ns) => el(doc, tag, list, body, ns)
  const status = s('samlp:Status', [], s('samlp:StatusCode', [['Value', p.status]], ''))
  const body = s('saml:Issuer', [], p.issuer, [` xmlns:saml="${A}"`, '']) + sig + status + inner
  const ns: Ns = [` xmlns:samlp="${P}"`, ` xmlns:samlp='${P}' xmlns:saml='${A}'`]
  const list: Attr[] = [['Destination', p.destination], ['ID', p.responseId], ['InResponseTo', p.responseIrt], ['IssueInstant', INSTANT], ['Version', '2.0']]
  return s('samlp:Response', list, body, ns)
}

function signedInfoBody(doc: boolean, uri: string, digest: string, alg: string): string {
  const s = (tag: string, list: Attr[], body: string) => el(doc, tag, list, body)
  const transforms = s('ds:Transforms', [], s('ds:Transform', [['Algorithm', `${D}enveloped-signature`]], '') + s('ds:Transform', [['Algorithm', EXC]], ''))
  const reference =
    transforms + s('ds:DigestMethod', [['Algorithm', 'http://www.w3.org/2001/04/xmlenc#sha256']], '') + s('ds:DigestValue', [], digest)
  return s('ds:CanonicalizationMethod', [['Algorithm', EXC]], '') + s('ds:SignatureMethod', [['Algorithm', alg]], '') + s('ds:Reference', [['URI', uri]], reference)
}

async function sign(key: TestKey, canonElement: string, id: string, opts: SigOptions): Promise<{ canon: string; doc: string }> {
  const uri = opts.refUri ?? `#${id}`
  const alg = opts.sigAlg ?? RSA_SHA256
  const digest = await digestText(canonElement)
  const signedInfo = el(false, 'ds:SignedInfo', [], signedInfoBody(false, uri, digest, alg), [` xmlns:ds="${D}"`, ''])
  const value = await signText(key, signedInfo)
  const make = (doc: boolean) => {
    const s = (tag: string, body: string, ns?: Ns) => el(doc, tag, [], body, ns)
    const keyInfo = s('ds:KeyInfo', s('ds:X509Data', s('ds:X509Certificate', 'AAAA')))
    const parts = s('ds:SignedInfo', signedInfoBody(doc, uri, digest, alg)) + s('ds:SignatureValue', value) + keyInfo
    return s('ds:Signature', parts, [` xmlns:ds="${D}"`, ` xmlns:ds='${D}'`])
  }
  return { canon: make(false), doc: make(true) }
}

/** Builds a signed Response document in non-canonical form. */
export async function buildResponse(key: TestKey, p: Params, mode: Mode, opts: SigOptions = {}): Promise<string> {
  let assertionCanon = assertion(p, '', false)
  let assertionDoc = assertion(p, '', true)
  if (mode !== 'response') {
    const sig = await sign(key, assertionCanon, p.assertionId, opts)
    assertionCanon = assertion(p, sig.canon, false)
    assertionDoc = assertion(p, sig.doc, true)
  }
  let responseSig = ''
  if (mode !== 'assertion') {
    responseSig = (await sign(key, response(p, assertionCanon, '', false), p.responseId, opts)).doc
  }
  return `<?xml version="1.0" encoding="UTF-8"?>${response(p, assertionDoc, responseSig, true)}`
}

export function encodeResponse(xml: string): string {
  return Buffer.from(xml, 'utf8').toString('base64')
}
