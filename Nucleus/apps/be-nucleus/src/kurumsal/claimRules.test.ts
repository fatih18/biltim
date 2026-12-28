import { describe, expect, test } from 'bun:test'
import {
  attributesFromClaims,
  carriesNationalId,
  hasForbiddenClaim,
  isForbiddenClaim,
  parseClaimRules,
  rulesHold,
  withoutForbidden,
} from './claimRules'

describe('isForbiddenClaim', () => {
  test('known spellings, any case and separators', () => {
    for (const name of ['turkishCitizenshipNumber', 'TCKN', 'tcKimlik', 'tc_kimlik_no', 'tc-kimlik-no', 'Citizenship Number', 'nationalId', 'national_id']) {
      expect(isForbiddenClaim(name)).toBe(true)
    }
  })
  test('ordinary claims pass', () => {
    for (const name of ['email', 'sub', 'given_name', 'department']) expect(isForbiddenClaim(name)).toBe(false)
  })
})

describe('parseClaimRules', () => {
  test('trims, skips blanks, bad lines and forbidden names', () => {
    const text = ' dept = quality \n\nnoequals\n=x\ny=\ntckn=123\ngroups=a=b\r\nrole=admin'
    expect(parseClaimRules(text)).toEqual([
      { claim: 'dept', value: 'quality' },
      { claim: 'groups', value: 'a=b' },
      { claim: 'role', value: 'admin' },
    ])
  })
  test('at most ten rules', () => {
    const text = Array.from({ length: 15 }, (_, i) => `c${i}=v`).join('\n')
    expect(parseClaimRules(text).length).toBe(10)
  })
})

describe('attributesFromClaims', () => {
  test('flattens scalars and arrays, leaves out objects, null and forbidden', () => {
    const attrs = attributesFromClaims({
      email: 'a@b.c',
      age: 7,
      ok: true,
      groups: ['x', 2, false, null, { n: 1 }],
      nested: { a: 'b' },
      none: null,
      turkishCitizenshipNumber: '12345678901',
      TCKN: ['1'],
    })
    expect(attrs).toEqual({ email: ['a@b.c'], age: ['7'], ok: ['true'], groups: ['x', '2', 'false'] })
  })
})

describe('withoutForbidden / hasForbiddenClaim', () => {
  test('drops forbidden names only', () => {
    expect(withoutForbidden({ a: ['1'], tc_kimlik_no: ['2'] })).toEqual({ a: ['1'] })
    expect(hasForbiddenClaim(['a', 'nationalId'])).toBe(true)
    expect(hasForbiddenClaim(['a', 'b'])).toBe(false)
  })
})

describe('rulesHold', () => {
  test('single and multi-valued attributes', () => {
    const attrs = { dept: ['quality'], groups: ['a', ' b '] }
    expect(rulesHold(attrs, [])).toBe(true)
    expect(rulesHold(attrs, [{ claim: 'dept', value: 'quality' }])).toBe(true)
    expect(rulesHold(attrs, [{ claim: 'groups', value: 'b' }])).toBe(true)
    expect(rulesHold(attrs, [{ claim: 'groups', value: 'c' }])).toBe(false)
    expect(rulesHold(attrs, [{ claim: 'missing', value: 'x' }])).toBe(false)
    expect(rulesHold(attrs, [{ claim: 'dept', value: 'quality' }, { claim: 'groups', value: 'z' }])).toBe(false)
  })
  test('exact, case-sensitive', () => {
    expect(rulesHold({ dept: ['Quality'] }, [{ claim: 'dept', value: 'quality' }])).toBe(false)
  })
})

describe('carriesNationalId', () => {
  test('top level, nested and in arrays; plain claims do not', () => {
    expect(carriesNationalId({ sub: 'a', email: 'a@b.c' })).toBe(false)
    expect(carriesNationalId({ TCKN: '1' })).toBe(true)
    expect(carriesNationalId({ extra: { 'Turkish-Citizenship-Number': '1' } })).toBe(true)
    expect(carriesNationalId({ list: [{ ok: 'x' }, { tc_no: '1' }] })).toBe(true)
    expect(carriesNationalId({ preferred_username: '12345678901' })).toBe(true)
    expect(carriesNationalId({ upn: '12345678901@firma.com' })).toBe(true)
    expect(carriesNationalId({ a: { uid: 12345678901 } })).toBe(true)
    expect(carriesNationalId({ iat: 1900000000, exp: 1900003600 })).toBe(false)
    expect(carriesNationalId({ a: { b: { c: { d: { e: { f: { g: { tckn: '1' } } } } } } } })).toBe(false)
  })
})
