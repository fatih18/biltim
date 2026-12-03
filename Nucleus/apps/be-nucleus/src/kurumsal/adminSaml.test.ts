import { beforeEach, describe, expect, test } from 'bun:test'
import type { Sql } from '../db'
import type { AdminDeps } from './adminDeps'
import { kurumsalSettings, kurumsalSpMetadata } from './adminRoutes'
import { kurumsalIdpMetadata, kurumsalTest } from './adminTest'
import { makeTestKey } from './saml/testKit'
import { settingsFrom } from './settings'
import { ENV, NOW, resetCaches } from './testSupport'

beforeEach(resetCaches)

const MD = 'urn:oasis:names:tc:SAML:2.0:metadata'
const DS = 'http://www.w3.org/2000/09/xmldsig#'
const keyUser: Sql = async (text) => (text.includes('from main.users') ? [{ is_god: false }] : [{ name: 'content manager core team' }])
const auditor: Sql = async (text) => (text.includes('from main.users') ? [{ is_god: false }] : [{ name: 'auditor' }])

async function metadata(): Promise<string> {
  const key = await makeTestKey()
  return `<md:EntityDescriptor xmlns:md="${MD}" xmlns:ds="${DS}" entityID="https://idp.test/x"><md:IDPSSODescriptor protocolSupportEnumeration="urn:oasis:names:tc:SAML:2.0:protocol"><md:KeyDescriptor use="signing"><ds:KeyInfo><ds:X509Data><ds:X509Certificate>${key.certificate}</ds:X509Certificate></ds:X509Data></ds:KeyInfo></md:KeyDescriptor><md:SingleSignOnService Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-Redirect" Location="https://idp.test/sso"/></md:IDPSSODescriptor></md:EntityDescriptor>`
}

function depsWith(read: Sql, values: [string, string][], fetcher: AdminDeps['fetcher'] = async () => new Response('x', { status: 500 })): AdminDeps {
  const settings = settingsFrom(new Map([['enabled', 'true'], ['activeProfile', 'test']]), new Map([['test', new Map(values)]]))
  const fields = { test: [], preprod: [], prod: [] }
  return { read, fetcher, env: ENV, now: () => NOW, readStore: async () => ({ settings, globalFields: [], profileFields: fields, storeAvailable: true }) }
}

const ACS = 'https://app.test/auth/kurumsal/saml/acs'

describe('settings view for SAML', () => {
  test('ready with metadata and ACS; SP metadata and the IdP summary are in the view', async () => {
    const xml = await metadata()
    const outcome = await kurumsalSettings('u1', depsWith(keyUser, [['method', 'saml'], ['samlAcsUrl', ACS], ['samlIdpMetadata', xml]]))
    const data = JSON.parse(JSON.stringify(outcome.body.data))
    expect(data.ready).toBe(true)
    const test = data.profiles[0]
    expect(test).toMatchObject({ id: 'test', method: 'saml', ready: true, missing: [], effective: { samlEntityId: 'https://app.test/auth/kurumsal/saml', matchClaim: 'NameID' } })
    expect(test.saml.idp).toMatchObject({ ok: true, entityId: 'https://idp.test/x', ssoUrl: 'https://idp.test/sso' })
    expect(test.saml.spMetadataXml).toContain(`Location="${ACS}"`)
    expect(JSON.stringify(data)).not.toContain('<md:IDPSSODescriptor')
  })

  test('unreadable stored metadata is not ready and says so', async () => {
    const outcome = await kurumsalSettings('u1', depsWith(keyUser, [['method', 'saml'], ['samlAcsUrl', ACS], ['samlIdpMetadata', '<nope/>']]))
    const test = JSON.parse(JSON.stringify(outcome.body.data)).profiles[0]
    expect(test.ready).toBe(false)
    expect(test.missing).toContain('idpMetadata')
  })
})

describe('kurumsalTest for SAML', () => {
  test('reads the stored metadata; none stored is a failed, not an error', async () => {
    const xml = await metadata()
    const ok = await kurumsalTest('u1', { profile: 'test' }, depsWith(keyUser, [['method', 'saml'], ['samlAcsUrl', ACS], ['samlIdpMetadata', xml]]))
    expect(ok.body.data).toMatchObject({ method: 'saml', ok: true, entityId: 'https://idp.test/x' })
    const none = await kurumsalTest('u1', {}, depsWith(keyUser, [['method', 'saml']]))
    expect(none.status).toBe(200)
    expect(none.body.data).toMatchObject({ method: 'saml', ok: false, code: 'saml_metadata' })
  })
})

describe('kurumsalIdpMetadata', () => {
  test('pasted XML is read and returned for saving; nothing is stored', async () => {
    const xml = await metadata()
    const outcome = await kurumsalIdpMetadata('u1', { xml }, depsWith(keyUser, []))
    expect(outcome.body.data).toMatchObject({ ok: true, code: 'ok', xml, entityId: 'https://idp.test/x', ssoUrl: 'https://idp.test/sso' })
  })
  test('an address is fetched; a bad answer, empty input and garbage are named', async () => {
    const xml = await metadata()
    const serve: AdminDeps['fetcher'] = async (url) => (url === 'https://idp.test/md' ? new Response(xml) : new Response('no', { status: 404 }))
    expect((await kurumsalIdpMetadata('u1', { url: 'https://idp.test/md' }, depsWith(keyUser, [], serve))).body.data).toMatchObject({ ok: true })
    expect((await kurumsalIdpMetadata('u1', { url: 'https://idp.test/other' }, depsWith(keyUser, [], serve))).body.data).toMatchObject({ ok: false, code: 'fetch_failed' })
    expect((await kurumsalIdpMetadata('u1', {}, depsWith(keyUser, []))).body.data).toMatchObject({ ok: false, code: 'empty' })
    expect((await kurumsalIdpMetadata('u1', { xml: 'not xml' }, depsWith(keyUser, []))).body.data).toMatchObject({ ok: false })
    expect((await kurumsalIdpMetadata('u1', { xml: 'x'.repeat(300_000) }, depsWith(keyUser, []))).body.data).toMatchObject({ ok: false, code: 'too_large' })
  })
  test('only Merkez Ekip', async () => {
    expect((await kurumsalIdpMetadata('u1', { xml: 'x' }, depsWith(auditor, []))).status).toBe(403)
    expect((await kurumsalIdpMetadata(null, { xml: 'x' }, depsWith(keyUser, []))).status).toBe(401)
  })
})

describe('kurumsalSpMetadata', () => {
  test('downloads the XML once the ACS address is known; 404 before', async () => {
    const ready = await kurumsalSpMetadata('u1', 'test', depsWith(keyUser, [['method', 'saml'], ['samlAcsUrl', ACS]]))
    expect(ready.headers.get('content-disposition')).toContain('biltim-5s-sp-metadata-test.xml')
    expect(await ready.text()).toContain('md:SPSSODescriptor')
    expect((await kurumsalSpMetadata('u1', undefined, depsWith(keyUser, []))).status).toBe(404)
    expect((await kurumsalSpMetadata('u1', 'test', depsWith(auditor, []))).status).toBe(403)
  })
})
