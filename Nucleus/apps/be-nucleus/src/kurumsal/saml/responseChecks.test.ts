import { beforeAll, describe, expect, test } from 'bun:test'
import { codeOf, readBuilt } from './responseKit'
import { type Params } from './testDocs'
import { makeTestKey, type TestKey } from './testKit'

let key: TestKey

beforeAll(async () => {
  key = await makeTestKey()
})

// Every document below is validly signed; only the checked claim is wrong.
describe('claims of a validly signed response', () => {
  const cases: [string, string, Partial<Params>][] = [
    ['issuer differs', 'saml_issuer', { issuer: 'https://evil.test/realm' }],
    ['audience differs', 'saml_audience', { audience: 'https://other.test/sp' }],
    ['recipient differs', 'saml_subject', { recipient: 'https://app.test/other' }],
    ['destination differs', 'saml_destination', { destination: 'https://app.test/other' }],
    ['window is past', 'saml_time', { notOnOrAfter: '2026-01-01T00:10:00Z' }],
    ['window has not started', 'saml_time', { notBefore: '2026-01-01T00:40:00Z' }],
    ['subject confirmation is past', 'saml_subject', { subjectNotOnOrAfter: '2026-01-01T00:10:00Z' }],
    ['NameID is blank', 'saml_subject', { nameId: ' ' }],
    ['InResponseTo missing on the Response', 'saml_in_response_to', { responseIrt: undefined }],
    ['InResponseTo missing on the confirmation', 'saml_in_response_to', { subjectIrt: undefined }],
    ['InResponseTo differs', 'saml_in_response_to', { subjectIrt: '_req2' }],
  ]
  test.each(cases)('%s', async (_name, code, change) => {
    expect(codeOf(await readBuilt(key, change))).toBe(code)
  })

  test('inside the clock skew the window still holds', async () => {
    expect((await readBuilt(key, { notOnOrAfter: '2026-01-01T00:29:00Z' })).ok).toBe(true)
    expect((await readBuilt(key, { notBefore: '2026-01-01T00:31:00Z' })).ok).toBe(true)
  })
  test('a zero skew closes it', async () => {
    expect(codeOf(await readBuilt(key, { notOnOrAfter: '2026-01-01T00:29:00Z' }, 'both', { clockSkewSeconds: 0 }))).toBe('saml_time')
  })
  test('a national identity number never reaches a failure', async () => {
    const result = await readBuilt(key, { nameId: '12345678901', audience: 'https://other.test/sp' })
    expect(result.ok).toBe(false)
    expect(JSON.stringify(result)).not.toContain('12345678901')
  })
})
