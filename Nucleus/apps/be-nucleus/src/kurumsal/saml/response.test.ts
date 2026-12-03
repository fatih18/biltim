import { beforeAll, describe, expect, test } from 'bun:test'
import { readSamlResponse } from './response'
import { codeOf, idpFor, readBuilt, readXml } from './responseKit'
import { ACS, buildResponse, type Mode, NOW, PARAMS, SP } from './testDocs'
import { makeTestKey, type TestKey } from './testKit'

let key: TestKey
let other: TestKey

beforeAll(async () => {
  key = await makeTestKey()
  other = await makeTestKey('other.test')
})

const build = (mode: Mode) => buildResponse(key, PARAMS, mode)

describe('accepted', () => {
  test.each<Mode>(['assertion', 'response', 'both'])('signed on %s', async (mode) => {
    const result = await readBuilt(key, {}, mode)
    if (!result.ok) throw new Error(result.detail)
    expect(result.assertion).toEqual({
      assertionId: '_a1',
      nameId: 'user@x.test',
      nameIdFormat: 'urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress',
      attributes: { mail: ['user@x.test'], 'urn:oid:0.9.2342.19200300.100.1.3': ['user@x.test'], blank: [''] },
      inResponseTo: '_req1',
      notOnOrAfter: Date.parse('2026-01-01T01:00:00Z') / 1000,
      sessionIndex: 'sess-1',
    })
  })
  test('a response without Destination and Response Issuer checks still passes', async () => {
    expect((await readBuilt(key, { destination: undefined })).ok).toBe(true)
  })
})

describe('refused before any claim is read', () => {
  const edits: [string, string, Mode, (x: string) => string][] = [
    ['one byte changes (assertion signed)', 'saml_signature', 'assertion', (x) => x.replace('user@x.test', 'evil@x.test')],
    ['one byte changes (response signed)', 'saml_signature', 'response', (x) => x.replace('user@x.test', 'evil@x.test')],
    ['response attribute changes while the assertion stays signed', 'saml_signature', 'both', (x) => x.replace("ID='_r1'", "ID='_r9'")],
    ['no signature at all', 'saml_signature_missing', 'assertion', (x) => x.replace(/<ds:Signature[\s\S]*<\/ds:Signature >/, '')],
    ['two Assertion elements', 'saml_structure', 'assertion', (x) => x.replace('</samlp:Response >', "<saml:Assertion ID='_evil'/></samlp:Response >")],
    ['assertion inside another element', 'saml_structure', 'assertion', (x) => x.replace('<saml:Assertion ', '<samlp:Extensions ><saml:Assertion ').replace('</saml:Assertion >', '</saml:Assertion ></samlp:Extensions >')],
    ['signature elsewhere', 'saml_signature', 'assertion', (x) => x.replace('</samlp:Response >', "<samlp:Extensions ><ds:Signature xmlns:ds='http://www.w3.org/2000/09/xmldsig#'/></samlp:Extensions ></samlp:Response >")],
    ['encrypted assertion', 'saml_encrypted', 'assertion', (x) => x.replace('</samlp:Response >', '<saml:EncryptedAssertion/></samlp:Response >')],
    ['document type declaration', 'saml_xml', 'assertion', (x) => x.replace('?>', '?><!DOCTYPE r>')],
    ['comment', 'saml_xml', 'assertion', (x) => x.replace('<samlp:Status >', '<!-- c --><samlp:Status >')],
    ['status not Success', 'saml_status', 'assertion', (x) => x.replace('status:Success', 'status:Responder')],
  ]
  test.each(edits)('%s', async (_name, code, mode, edit) => {
    expect(codeOf(await readXml(key, edit(await build(mode))))).toBe(code)
  })

  test('signed by another key', async () => {
    expect(codeOf(await readXml(other, await build('both')))).toBe('saml_signature')
  })
  test('rsa-sha1 signature', async () => {
    const xml = await buildResponse(key, PARAMS, 'assertion', { sigAlg: 'http://www.w3.org/2000/09/xmldsig#rsa-sha1' })
    expect(codeOf(await readXml(key, xml))).toBe('saml_signature_algorithm')
  })
  test('not base64, empty and oversized input', async () => {
    const base = { idp: idpFor(key), spEntityId: SP, acsUrl: ACS, now: NOW }
    expect(codeOf(await readSamlResponse({ ...base, samlResponseBase64: '***' }))).toBe('saml_xml')
    expect(codeOf(await readSamlResponse({ ...base, samlResponseBase64: '' }))).toBe('saml_xml')
    expect(codeOf(await readSamlResponse({ ...base, samlResponseBase64: 'A'.repeat(400_000) }))).toBe('saml_xml')
  })
  test('root is not a Response', async () => {
    expect(codeOf(await readXml(key, '<a/>'))).toBe('saml_structure')
  })
})
