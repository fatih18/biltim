import { beforeAll, describe, expect, test } from 'bun:test'
import { descendants } from './dom'
import { verifyEnvelopedSignature } from './signature'
import { buildResponse, type Mode, PARAMS, RSA_SHA1, type SigOptions } from './testDocs'
import { makeTestKey, type TestKey } from './testKit'
import { parseXml, type XmlElement } from './xml'

let key: TestKey
let other: TestKey

beforeAll(async () => {
  key = await makeTestKey('idp-one.test')
  other = await makeTestKey('idp-two.test')
})

function parse(xml: string): { root: XmlElement; assertion: XmlElement } {
  const parsed = parseXml(xml)
  if (!parsed.ok) throw new Error(parsed.detail)
  const assertion = descendants(parsed.root).find((e) => e.local === 'Assertion')
  if (assertion === undefined) throw new Error('no assertion')
  return { root: parsed.root, assertion }
}

async function check(mode: Mode, which: 'assertion' | 'response', edit: (xml: string) => string = (x) => x, opts: SigOptions = {}, signer: TestKey = key, certs = [key.certificate]) {
  const { root, assertion } = parse(edit(await buildResponse(signer, PARAMS, mode, opts)))
  return verifyEnvelopedSignature(which === 'assertion' ? assertion : root, root, certs)
}

function codeOf(result: { ok: boolean; code?: string }): string {
  return result.ok ? 'ok' : (result.code ?? '')
}

describe('accepted although the document is not canonical', () => {
  test('assertion signed', async () => expect(await check('assertion', 'assertion')).toEqual({ ok: true }))
  test('response signed', async () => expect(await check('response', 'response')).toEqual({ ok: true }))
  test('both signed', async () => {
    expect(await check('both', 'assertion')).toEqual({ ok: true })
    expect(await check('both', 'response')).toEqual({ ok: true })
  })
  test('a second, unreadable certificate is skipped', async () => {
    expect(await check('assertion', 'assertion', undefined, {}, key, ['AAAA', key.certificate])).toEqual({ ok: true })
  })
})

describe('refused', () => {
  test('one byte of the assertion changes', async () => {
    expect(codeOf(await check('assertion', 'assertion', (x) => x.replace('user@x.test', 'evil@x.test')))).toBe('saml_signature')
    expect(codeOf(await check('response', 'response', (x) => x.replace('user@x.test', 'evil@x.test')))).toBe('saml_signature')
  })
  test('signature by another key', async () => {
    expect(codeOf(await check('assertion', 'assertion', undefined, {}, other))).toBe('saml_signature')
  })
  test('key material inside KeyInfo is never used', async () => {
    const swap = (x: string) => x.replace('AAAA', other.certificate)
    expect(codeOf(await check('assertion', 'assertion', swap, {}, other))).toBe('saml_signature')
  })
  test('no readable certificate at all', async () => {
    expect(codeOf(await check('assertion', 'assertion', undefined, {}, key, ['AAAA']))).toBe('saml_signature')
  })
  test('RSA key under 2048 bits', async () => {
    const small = await makeTestKey('small.test', 1024)
    expect(codeOf(await check('assertion', 'assertion', undefined, {}, small, [small.certificate]))).toBe('saml_signature')
  })
  test('Reference names another ID', async () => {
    expect(codeOf(await check('assertion', 'assertion', undefined, { refUri: '#_other' }))).toBe('saml_signature')
  })
  test('the same ID appears twice', async () => {
    const dup = (x: string) => x.replace('</samlp:Response >', "<samlp:Extensions ID='_a1'/></samlp:Response >")
    expect(codeOf(await check('assertion', 'assertion', dup))).toBe('saml_signature')
  })
  test('rsa-sha1', async () => {
    expect(codeOf(await check('assertion', 'assertion', undefined, { sigAlg: RSA_SHA1 }))).toBe('saml_signature_algorithm')
  })
  test('missing enveloped-signature transform', async () => {
    const drop = (x: string) => x.replace(/<ds:Transform Algorithm='[^']*enveloped-signature' \/>/, '')
    expect(codeOf(await check('assertion', 'assertion', drop))).toBe('saml_signature_algorithm')
  })
  test('element without a signature', async () => {
    expect(codeOf(await check('response', 'assertion'))).toBe('saml_signature_missing')
  })
})
