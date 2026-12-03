// AuthnRequest construction and the HTTP-Redirect binding (deflate + base64, unsigned).
import { randomBytes } from 'node:crypto'
import { deflateRawSync } from 'node:zlib'
import { escapeXml } from './dom'
import { NS } from './types'

export function newRequestId(): string {
  return `_${randomBytes(16).toString('hex')}`
}

export function buildAuthnRequest(input: {
  id: string
  issueInstant: string
  destination: string
  acsUrl: string
  spEntityId: string
}): string {
  const e = escapeXml
  return [
    `<samlp:AuthnRequest xmlns:samlp="${NS.protocol}" xmlns:saml="${NS.assertion}"`,
    ` ID="${e(input.id)}" Version="2.0" IssueInstant="${e(input.issueInstant)}"`,
    ` Destination="${e(input.destination)}"`,
    ' ProtocolBinding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST"',
    ` AssertionConsumerServiceURL="${e(input.acsUrl)}">`,
    `<saml:Issuer>${e(input.spEntityId)}</saml:Issuer>`,
    '<samlp:NameIDPolicy Format="urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress" AllowCreate="true"/>',
    '</samlp:AuthnRequest>',
  ].join('')
}

/** `ssoUrl` must be a valid absolute URL (metadata parsing guarantees http(s)). */
export function redirectBindingUrl(input: { ssoUrl: string; requestXml: string; relayState: string }): string {
  const url = new URL(input.ssoUrl)
  url.searchParams.append('SAMLRequest', deflateRawSync(Buffer.from(input.requestXml, 'utf8')).toString('base64'))
  url.searchParams.append('RelayState', input.relayState)
  return url.toString()
}
