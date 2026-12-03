// IdP metadata reader and SP metadata writer. Metadata signatures are not
// checked: the operator supplies the document from the panel.
import { createHash, X509Certificate } from 'node:crypto'
import { attr, children, escapeXml, firstChild, textOf } from './dom'
import { fail, type IdpMetadata, NS, type SamlFailure } from './types'
import { parseXml, type XmlElement } from './xml'

const REDIRECT = 'urn:oasis:names:tc:SAML:2.0:bindings:HTTP-Redirect'
const POST = 'urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST'

function readable(base64: string): boolean {
  try {
    return new X509Certificate(Buffer.from(base64, 'base64')).publicKey.type === 'public'
  } catch {
    return false
  }
}

function descriptorOf(root: XmlElement): XmlElement | SamlFailure {
  if (root.ns !== NS.metadata) return fail('saml_metadata', 'not a metadata document')
  if (root.local === 'EntityDescriptor') return root
  if (root.local === 'EntitiesDescriptor') {
    const entities = children(root, NS.metadata, 'EntityDescriptor')
    const only = entities[0]
    if (entities.length === 1 && only !== undefined) return only
    return fail('saml_metadata', 'exactly one EntityDescriptor required')
  }
  return fail('saml_metadata', 'root is not an EntityDescriptor')
}

export function parseIdpMetadata(xml: string): { ok: true; idp: IdpMetadata } | SamlFailure {
  const parsed = parseXml(xml)
  if (!parsed.ok) return fail('saml_metadata', 'metadata is not readable XML')
  const entity = descriptorOf(parsed.root)
  if ('ok' in entity) return entity
  const entityId = attr(entity, 'entityID')
  if (entityId === undefined || entityId.trim() === '') return fail('saml_metadata', 'entityID missing')
  const idp = firstChild(entity, NS.metadata, 'IDPSSODescriptor')
  if (idp === undefined) return fail('saml_metadata', 'IDPSSODescriptor missing')
  const certificates: string[] = []
  for (const key of children(idp, NS.metadata, 'KeyDescriptor')) {
    const use = attr(key, 'use')
    if (use !== undefined && use !== 'signing') continue
    for (const info of children(key, NS.dsig, 'KeyInfo')) {
      for (const data of children(info, NS.dsig, 'X509Data')) {
        for (const cert of children(data, NS.dsig, 'X509Certificate')) {
          const base64 = textOf(cert).replace(/\s+/g, '')
          if (readable(base64) && !certificates.includes(base64)) certificates.push(base64)
        }
      }
    }
  }
  if (certificates.length === 0) return fail('saml_metadata', 'no readable signing certificate')
  const service = children(idp, NS.metadata, 'SingleSignOnService').find((s) => {
    const location = attr(s, 'Location') ?? ''
    return attr(s, 'Binding') === REDIRECT && /^https?:\/\/[^\s]+$/i.test(location)
  })
  const ssoRedirectUrl = service === undefined ? undefined : attr(service, 'Location')
  if (ssoRedirectUrl === undefined) return fail('saml_metadata', 'no HTTP-Redirect SingleSignOnService')
  return { ok: true, idp: { entityId, ssoRedirectUrl, certificates } }
}

/** SHA-256 of each certificate's DER, upper-case hex pairs joined by ':'. */
export function certificateFingerprints(idp: IdpMetadata): string[] {
  return idp.certificates.map((cert) => {
    const hex = createHash('sha256').update(Buffer.from(cert, 'base64')).digest('hex').toUpperCase()
    return (hex.match(/../g) ?? []).join(':')
  })
}

export function buildSpMetadata(input: { entityId: string; acsUrl: string }): string {
  const entityId = escapeXml(input.entityId)
  const acs = escapeXml(input.acsUrl)
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<md:EntityDescriptor xmlns:md="${NS.metadata}" entityID="${entityId}">`,
    `<md:SPSSODescriptor AuthnRequestsSigned="false" WantAssertionsSigned="true" protocolSupportEnumeration="${NS.protocol}">`,
    '<md:NameIDFormat>urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress</md:NameIDFormat>',
    `<md:AssertionConsumerService Binding="${POST}" Location="${acs}" index="0" isDefault="true"/>`,
    '</md:SPSSODescriptor>',
    '</md:EntityDescriptor>',
  ].join('')
}
