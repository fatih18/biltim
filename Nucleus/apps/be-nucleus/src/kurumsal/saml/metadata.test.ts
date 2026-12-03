import { describe, expect, test } from 'bun:test'
import { buildSpMetadata, certificateFingerprints, parseIdpMetadata } from './metadata'
import { makeTestKey } from './testKit'
import { descendants } from './dom'
import { parseXml } from './xml'

const MD = 'urn:oasis:names:tc:SAML:2.0:metadata'
const DS = 'http://www.w3.org/2000/09/xmldsig#'

function keyDescriptor(cert: string, use?: string): string {
  const u = use === undefined ? '' : ` use="${use}"`
  return `<md:KeyDescriptor${u}><ds:KeyInfo><ds:X509Data><ds:X509Certificate>\n  ${cert}\n</ds:X509Certificate></ds:X509Data></ds:KeyInfo></md:KeyDescriptor>`
}

function descriptor(inner: string, entity = 'https://idp.test/realms/kurum'): string {
  return `<md:EntityDescriptor xmlns:md="${MD}" xmlns:ds="${DS}" entityID="${entity}"><md:IDPSSODescriptor protocolSupportEnumeration="urn:oasis:names:tc:SAML:2.0:protocol">${inner}</md:IDPSSODescriptor></md:EntityDescriptor>`
}

const services =
  '<md:SingleSignOnService Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST" Location="https://idp.test/sso/post"/>' +
  '<md:SingleSignOnService Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-Redirect" Location="https://idp.test/sso/redirect"/>'

describe('parseIdpMetadata', () => {
  test('Keycloak style descriptor with two key descriptors', async () => {
    const a = await makeTestKey('a.test')
    const b = await makeTestKey('b.test')
    const parsed = parseIdpMetadata(descriptor(keyDescriptor(a.certificate, 'signing') + keyDescriptor(b.certificate) + keyDescriptor('AAAA', 'encryption') + services))
    if (!parsed.ok) throw new Error(parsed.detail)
    expect(parsed.idp).toEqual({ entityId: 'https://idp.test/realms/kurum', ssoRedirectUrl: 'https://idp.test/sso/redirect', certificates: [a.certificate, b.certificate] })
    const prints = certificateFingerprints(parsed.idp)
    expect(prints).toHaveLength(2)
    expect(prints[0]).toMatch(/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/)
  })

  test('EntitiesDescriptor with one EntityDescriptor', async () => {
    const a = await makeTestKey()
    const inner = descriptor(keyDescriptor(a.certificate) + services)
    const wrapped = `<md:EntitiesDescriptor xmlns:md="${MD}">${inner}</md:EntitiesDescriptor>`
    expect(parseIdpMetadata(wrapped).ok).toBe(true)
  })

  test('missing parts are saml_metadata', async () => {
    const a = await makeTestKey()
    const cert = keyDescriptor(a.certificate)
    const cases: [string, string][] = [
      ['no certificate', descriptor(services)],
      ['unreadable certificate', descriptor(keyDescriptor('AAAA') + services)],
      ['only an encryption certificate', descriptor(keyDescriptor(a.certificate, 'encryption') + services)],
      ['no redirect service', descriptor(cert + services.split('<md:SingleSignOnService').slice(0, 2).join('<md:SingleSignOnService'))],
      ['redirect with a non-http location', descriptor(cert + '<md:SingleSignOnService Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-Redirect" Location="javascript:x"/>')],
      ['no entityID', descriptor(cert + services).replace(/ entityID="[^"]*"/, '')],
      ['no IDPSSODescriptor', `<md:EntityDescriptor xmlns:md="${MD}" entityID="x"/>`],
      ['not xml', 'nope'],
      ['wrong root', `<md:Other xmlns:md="${MD}"/>`],
    ]
    for (const [name, xml] of cases) {
      const parsed = parseIdpMetadata(xml)
      expect([name, parsed.ok ? 'ok' : parsed.code]).toEqual([name, 'saml_metadata'])
    }
  })
})

describe('buildSpMetadata', () => {
  test('parses and carries entityId and ACS, escaping values', () => {
    const xml = buildSpMetadata({ entityId: 'https://app.test/sp?a=1&b="2"', acsUrl: 'https://app.test/acs' })
    const parsed = parseXml(xml)
    if (!parsed.ok) throw new Error(parsed.detail)
    expect(parsed.root.attrs[0]?.value).toBe('https://app.test/sp?a=1&b="2"')
    const sp = descendants(parsed.root).find((e) => e.local === 'SPSSODescriptor')
    expect(sp?.attrs.map((a) => `${a.local}=${a.value}`)).toContain('WantAssertionsSigned=true')
    expect(sp?.attrs.map((a) => `${a.local}=${a.value}`)).toContain('AuthnRequestsSigned=false')
    const acs = descendants(parsed.root).find((e) => e.local === 'AssertionConsumerService')
    expect(acs?.attrs.map((a) => `${a.local}=${a.value}`)).toEqual([
      'Binding=urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST',
      'Location=https://app.test/acs',
      'index=0',
      'isDefault=true',
    ])
  })
})
