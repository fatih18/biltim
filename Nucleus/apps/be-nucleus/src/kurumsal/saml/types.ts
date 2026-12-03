// Shared types for the dependency-free SAML 2.0 service-provider library.

export type SamlErrorCode =
  | 'saml_xml'
  | 'saml_metadata'
  | 'saml_status'
  | 'saml_structure'
  | 'saml_encrypted'
  | 'saml_signature_missing'
  | 'saml_signature_algorithm'
  | 'saml_signature'
  | 'saml_issuer'
  | 'saml_destination'
  | 'saml_in_response_to'
  | 'saml_time'
  | 'saml_audience'
  | 'saml_subject'

/** `detail` is short fixed English text; never document content, names or values. */
export type SamlFailure = { ok: false; code: SamlErrorCode; detail: string }

export type IdpMetadata = {
  entityId: string
  ssoRedirectUrl: string
  /** Base64 DER, whitespace removed. */
  certificates: string[]
}

export type SamlAssertion = {
  assertionId: string
  nameId: string
  nameIdFormat: string
  attributes: { [name: string]: string[] }
  inResponseTo: string
  /** Epoch seconds. */
  notOnOrAfter: number
  sessionIndex: string
}

export function fail(code: SamlErrorCode, detail: string): SamlFailure {
  return { ok: false, code, detail }
}

export const NS = {
  protocol: 'urn:oasis:names:tc:SAML:2.0:protocol',
  assertion: 'urn:oasis:names:tc:SAML:2.0:assertion',
  metadata: 'urn:oasis:names:tc:SAML:2.0:metadata',
  dsig: 'http://www.w3.org/2000/09/xmldsig#',
  excC14n: 'http://www.w3.org/2001/10/xml-exc-c14n#',
  xml: 'http://www.w3.org/XML/1998/namespace',
} as const
