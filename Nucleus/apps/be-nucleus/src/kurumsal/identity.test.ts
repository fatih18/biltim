import { describe, expect, test } from 'bun:test'
import { identityFrom, subjectNamespace } from './identity'

const mapping = { matchClaim: 'email', matchDomain: '', nameClaim: '', requiredClaims: [], requireVerifiedEmail: true }
const base = { subject: 'u1', namespace: 'ns', attributes: { email: [' Ali@Firma.com '] }, emailVerified: true }

describe('subjectNamespace', () => {
  test('differs per profile, method and idp; 16 hex', () => {
    const a = subjectNamespace({ id: 'test', method: 'oidc' }, 'idp')
    expect(a).toMatch(/^[0-9a-f]{16}$/)
    expect(subjectNamespace({ id: 'test', method: 'oidc' }, 'idp')).toBe(a)
    expect(subjectNamespace({ id: 'prod', method: 'oidc' }, 'idp')).not.toBe(a)
    expect(subjectNamespace({ id: 'test', method: 'saml' }, 'idp')).not.toBe(a)
    expect(subjectNamespace({ id: 'test', method: 'oidc' }, 'other')).not.toBe(a)
  })
})

describe('identityFrom', () => {
  test('success: namespaced sub, lower-cased e-mail', () => {
    expect(identityFrom(base, mapping)).toEqual({ ok: true, identity: { sub: 'ns:u1', email: 'ali@firma.com', name: '' } })
  })
  test('refusals', () => {
    expect(identityFrom({ ...base, subject: '  ' }, mapping)).toEqual({ ok: false, code: 'kurumsal_no_subject' })
    expect(identityFrom({ ...base, attributes: {} }, mapping)).toEqual({ ok: false, code: 'kurumsal_no_email' })
    expect(identityFrom({ ...base, attributes: { email: ['nodomain'] } }, mapping)).toEqual({ ok: false, code: 'kurumsal_no_email' })
    expect(identityFrom({ ...base, emailVerified: false }, mapping)).toEqual({ ok: false, code: 'kurumsal_email_not_verified' })
    expect(identityFrom({ ...base, emailVerified: false }, { ...mapping, requireVerifiedEmail: false }).ok).toBe(true)
    expect(identityFrom({ ...base, emailVerified: null }, mapping).ok).toBe(true)
    const required = { ...mapping, requiredClaims: [{ claim: 'dept', value: 'quality' }] }
    expect(identityFrom(base, required)).toEqual({ ok: false, code: 'kurumsal_claim_required' })
    expect(identityFrom({ ...base, attributes: { ...base.attributes, dept: ['x', 'quality'] } }, required).ok).toBe(true)
  })
  test('domain completion', () => {
    const m = { ...mapping, matchClaim: 'uid', matchDomain: 'firma.com' }
    const r = identityFrom({ ...base, attributes: { uid: ['Veli'] } }, m)
    expect(r.ok && r.identity.email).toBe('veli@firma.com')
    const full = identityFrom({ ...base, attributes: { uid: ['v@other.com'] } }, m)
    expect(full.ok && full.identity.email).toBe('v@other.com')
    expect(identityFrom({ ...base, attributes: { uid: ['a@b@c'] } }, m).ok).toBe(false)
  })
  test('name fallbacks', () => {
    const nameOf = (attributes: { [k: string]: string[] }, nameClaim = ''): string => {
      const r = identityFrom({ ...base, attributes: { email: ['a@b.c'], ...attributes } }, { ...mapping, nameClaim })
      return r.ok ? r.identity.name : 'REFUSED'
    }
    expect(nameOf({ given_name: ['Ali'], family_name: ['Veli'], name: ['X'] })).toBe('Ali Veli')
    expect(nameOf({ givenName: ['Ali'], sn: ['Veli'] })).toBe('Ali Veli')
    expect(nameOf({ firstName: ['Ali'] })).toBe('Ali')
    expect(nameOf({ name: ['Tam Ad'], preferred_username: ['p'] })).toBe('Tam Ad')
    expect(nameOf({ displayName: ['Görünen'] })).toBe('Görünen')
    expect(nameOf({ preferred_username: ['kullanici'] })).toBe('kullanici')
    expect(nameOf({ preferred_username: ['12345678901'] })).toBe('')
    expect(nameOf({ name: ['12345678901'], displayName: ['Tam Ad'] })).toBe('Tam Ad')
    expect(nameOf({ given_name: ['Ada'], family_name: ['12345678901'] })).toBe('Ada')
    expect(nameOf({ name: ['Ada 12345678901'] })).toBe('')
    expect(nameOf({ cn: ['Özel'], name: ['X'] }, 'cn')).toBe('Özel')
    expect(nameOf({})).toBe('')
  })
  test('a forbidden attribute never appears in the result', () => {
    const attributes = { email: ['a@b.c'], turkishCitizenshipNumber: ['12345678901'], tckn: ['12345678901'] }
    const r = identityFrom({ ...base, attributes }, { ...mapping, nameClaim: 'turkishCitizenshipNumber' })
    expect(JSON.stringify(r)).not.toContain('12345678901')
    const viaMatch = identityFrom({ ...base, attributes }, { ...mapping, matchClaim: 'tckn' })
    expect(viaMatch).toEqual({ ok: false, code: 'kurumsal_no_email' })
  })
})

describe('national identity number as identifier', () => {
  const refused = { ok: false, code: 'kurumsal_identifier_tckn' } as const
  test('an 11-digit subject (NameID or sub) is refused', () => {
    expect(identityFrom({ ...base, subject: '12345678901' }, mapping)).toEqual(refused)
    expect(identityFrom({ ...base, subject: ' 12345678901 ' }, mapping)).toEqual(refused)
    expect(identityFrom({ ...base, subject: '1234567890' }, mapping).ok).toBe(true)
  })
  test('a subject equal to the token claim is refused', () => {
    const attributes = { ...base.attributes, turkishCitizenshipNumber: ['ABC-1'] }
    expect(identityFrom({ ...base, subject: 'ABC-1', attributes }, mapping)).toEqual(refused)
  })
  test('an 11-digit match value is refused, with or without a domain', () => {
    const m = { ...mapping, matchClaim: 'uid', matchDomain: 'firma.com' }
    expect(identityFrom({ ...base, attributes: { uid: ['12345678901'] } }, m)).toEqual(refused)
    expect(identityFrom({ ...base, attributes: { email: ['12345678901@firma.com'] } }, mapping)).toEqual(refused)
  })
  test('the number is never in the refusal', () => {
    expect(JSON.stringify(identityFrom({ ...base, subject: '12345678901' }, mapping))).not.toContain('12345678901')
  })
})
