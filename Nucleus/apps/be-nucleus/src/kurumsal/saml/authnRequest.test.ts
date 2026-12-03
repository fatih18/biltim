import { describe, expect, test } from 'bun:test'
import { inflateRawSync } from 'node:zlib'
import { buildAuthnRequest, newRequestId, redirectBindingUrl } from './authnRequest'
import { descendants } from './dom'
import { parseXml } from './xml'

const input = { id: '_abc', issueInstant: '2026-01-01T00:00:00Z', destination: 'https://idp.test/sso', acsUrl: 'https://app.test/acs?x=1&y=2', spEntityId: 'https://app.test/sp' }

describe('authn request', () => {
  test('request ids are an underscore and 32 hex characters, and differ', () => {
    const a = newRequestId()
    expect(a).toMatch(/^_[0-9a-f]{32}$/)
    expect(newRequestId()).not.toBe(a)
  })

  test('the request is well formed XML with the contracted fields', () => {
    const parsed = parseXml(buildAuthnRequest(input))
    if (!parsed.ok) throw new Error(parsed.detail)
    const values = Object.fromEntries(parsed.root.attrs.map((a) => [a.local, a.value]))
    expect(values).toMatchObject({
      ID: '_abc',
      Version: '2.0',
      Destination: 'https://idp.test/sso',
      AssertionConsumerServiceURL: 'https://app.test/acs?x=1&y=2',
      ProtocolBinding: 'urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST',
    })
    const policy = descendants(parsed.root).find((e) => e.local === 'NameIDPolicy')
    expect(policy?.attrs.map((a) => a.value)).toEqual(['urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress', 'true'])
  })

  test('redirect binding round-trips through inflateRawSync', () => {
    const xml = buildAuthnRequest(input)
    const url = new URL(redirectBindingUrl({ ssoUrl: 'https://idp.test/sso', requestXml: xml, relayState: 'state value+1' }))
    expect(inflateRawSync(Buffer.from(url.searchParams.get('SAMLRequest') ?? '', 'base64')).toString('utf8')).toBe(xml)
    expect(url.searchParams.get('RelayState')).toBe('state value+1')
    expect(url.searchParams.has('Signature')).toBe(false)
  })

  test('an existing query on the SSO URL is kept', () => {
    const url = new URL(redirectBindingUrl({ ssoUrl: 'https://idp.test/sso?realm=kurum', requestXml: '<a/>', relayState: 'r' }))
    expect(url.searchParams.get('realm')).toBe('kurum')
    expect(url.searchParams.has('SAMLRequest')).toBe(true)
  })
})
