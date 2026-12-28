import { describe, expect, test } from 'bun:test'
import {
  ACS_PATH,
  DEFAULT_SCOPES,
  activeProfile,
  defaultLogoutUrl,
  defaultSamlEntityId,
  isKurumsalReady,
  isProfileReady,
  missingKurumsalKeys,
  profileFrom,
  profileScope,
  settingsFrom,
} from './settings'
import { invalidProfileKeys } from './invalidKeys'

const oidc = new Map([
  ['issuer', 'https://authssotest.coldomain.com/idp/'],
  ['clientId', 'cid'],
  ['clientSecret', 'sec'],
  ['redirectUri', 'https://app.example/auth/kurumsal/callback'],
])
const saml = new Map([
  ['method', 'saml'],
  ['samlAcsUrl', `https://app.example${ACS_PATH}`],
  ['samlIdpMetadata', '<EntityDescriptor/>'],
])
const none = new Map<string, string>()

describe('profileFrom defaults', () => {
  test('empty profile', () => {
    const p = profileFrom('test', none)
    expect(p).toMatchObject({
      id: 'test', method: 'oidc', userType: 'internal', defaultRole: '', matchClaim: 'email',
      matchDomain: '', nameClaim: '', requiredClaims: [], scopes: DEFAULT_SCOPES, requireVerifiedEmail: true, logoutUrl: '',
    })
  })
  test('saml default match claim and entity id', () => {
    const p = profileFrom('prod', saml)
    expect(p.matchClaim).toBe('NameID')
    expect(p.samlEntityId).toBe('https://app.example/auth/kurumsal/saml')
    expect(profileFrom('prod', new Map([...saml, ['samlEntityId', 'urn:x']])).samlEntityId).toBe('urn:x')
  })
  test('unknown values fall back', () => {
    const p = profileFrom('test', new Map([['method', 'ldap'], ['userType', 'guest'], ['requireVerifiedEmail', 'x']]))
    expect(p).toMatchObject({ method: 'oidc', userType: 'internal', requireVerifiedEmail: true })
    expect(profileFrom('test', new Map([['requireVerifiedEmail', 'false'], ['userType', 'external']]))).toMatchObject({
      requireVerifiedEmail: false, userType: 'external',
    })
  })
  test('openid forced in scopes, logout from issuer', () => {
    expect(profileFrom('test', new Map([['scopes', 'profile email']])).scopes).toBe('openid profile email')
    expect(profileFrom('test', oidc).logoutUrl).toBe('https://authssotest.coldomain.com/idp/logout')
    expect(profileFrom('test', new Map([...oidc, ['logoutUrl', 'https://x.example/out']])).logoutUrl).toBe('https://x.example/out')
  })
  test('defaultRole whitelist, case-insensitive, returned in canonical spelling', () => {
    expect(profileFrom('test', new Map([['defaultRole', 'auditor']])).defaultRole).toBe('Auditor')
    expect(profileFrom('test', new Map([['defaultRole', 'FIELD MANAGER']])).defaultRole).toBe('Field Manager')
    expect(profileFrom('test', new Map([['defaultRole', 'godmin']])).defaultRole).toBe('')
  })
  test('matchDomain', () => {
    expect(profileFrom('test', new Map([['matchDomain', '@Colakoglu.com.tr']])).matchDomain).toBe('colakoglu.com.tr')
    expect(profileFrom('test', new Map([['matchDomain', 'a b@x']])).matchDomain).toBe('')
    expect(profileFrom('test', new Map([['matchDomain', 'nodot']])).matchDomain).toBe('')
  })
  test('forbidden claim names are dropped', () => {
    const p = profileFrom('test', new Map([
      ['matchClaim', 'turkishCitizenshipNumber'], ['nameClaim', 'tc_kimlik_no'],
      ['requiredClaims', 'tckn=1\ndept=quality'],
    ]))
    expect(p.matchClaim).toBe('email')
    expect(p.nameClaim).toBe('')
    expect(p.requiredClaims).toEqual([{ claim: 'dept', value: 'quality' }])
    expect(profileFrom('test', new Map([['method', 'saml'], ['matchClaim', 'nationalId']])).matchClaim).toBe('NameID')
  })
})

describe('settingsFrom', () => {
  test('active profile selection and fallback', () => {
    const profiles = new Map([['prod' as const, oidc]])
    const s = settingsFrom(new Map([['enabled', ' true '], ['activeProfile', 'prod']]), profiles)
    expect(s.enabled).toBe(true)
    expect(activeProfile(s).id).toBe('prod')
    expect(activeProfile(s).issuer).toBe('https://authssotest.coldomain.com/idp/')
    expect(s.profiles.test.issuer).toBe('')
    expect(settingsFrom(new Map([['activeProfile', 'staging']]), new Map()).activeProfile).toBe('test')
    expect(settingsFrom(new Map([['enabled', 'yes']]), new Map()).enabled).toBe(false)
  })
})

describe('readiness', () => {
  test('oidc', () => {
    expect(missingKurumsalKeys(settingsFrom(none, new Map()))).toEqual(['issuer', 'clientId', 'clientSecret', 'redirectUri'])
    expect(isProfileReady(profileFrom('test', oidc))).toBe(true)
    expect(isProfileReady(profileFrom('test', new Map([...oidc, ['issuer', 'not a url']])))).toBe(false)
    expect(isProfileReady(profileFrom('test', new Map([...oidc, ['redirectUri', 'ftp://x.example/cb']])))).toBe(false)
  })
  test('saml', () => {
    expect(isProfileReady(profileFrom('test', saml))).toBe(true)
    expect(missingKurumsalKeys(settingsFrom(none, new Map([['test', new Map([['method', 'saml']])]])))).toEqual(['samlAcsUrl', 'samlIdpMetadata'])
    expect(isProfileReady(profileFrom('test', new Map([...saml, ['samlAcsUrl', 'https://app.example/other']])))).toBe(false)
    expect(isProfileReady(profileFrom('test', new Map([...saml, ['samlIdpMetadata', '  ']])))).toBe(false)
  })
  test('kurumsal ready needs enabled and the active profile', () => {
    const profiles = new Map([['test' as const, oidc]])
    expect(isKurumsalReady(settingsFrom(new Map([['enabled', 'true']]), profiles))).toBe(true)
    expect(isKurumsalReady(settingsFrom(new Map([['enabled', 'false']]), profiles))).toBe(false)
    expect(isKurumsalReady(settingsFrom(new Map([['enabled', 'true'], ['activeProfile', 'prod']]), profiles))).toBe(false)
  })
})

describe('invalidProfileKeys', () => {
  test('names the oidc addresses that are no http(s) URL, not the empty ones', () => {
    const bad = new Map([...oidc, ['issuer', 'bu bir adres degil'], ['redirectUri', 'abc'], ['tokenUrl', 'ftp://x.example']])
    expect(invalidProfileKeys(profileFrom('test', bad))).toEqual(['issuer', 'redirectUri', 'tokenUrl'])
    expect(invalidProfileKeys(profileFrom('test', oidc))).toEqual([])
    expect(invalidProfileKeys(profileFrom('test', none))).toEqual([])
  })
  test('saml: the ACS address needs its path', () => {
    expect(invalidProfileKeys(profileFrom('test', new Map([...saml, ['samlAcsUrl', 'https://app.example/other']])))).toEqual(['samlAcsUrl'])
    expect(invalidProfileKeys(profileFrom('test', saml))).toEqual([])
  })
})

describe('helpers', () => {
  test('scope names', () => {
    expect(profileScope('preprod')).toBe('biltim.kurumsalSso.preprod')
  })
  test('defaultLogoutUrl', () => {
    expect(defaultLogoutUrl('https://x.example')).toBe('https://x.example/idp/logout')
    expect(defaultLogoutUrl('ftp://x.example')).toBe('')
  })
  test('defaultSamlEntityId', () => {
    expect(defaultSamlEntityId('https://a.example:8443/x/y')).toBe('https://a.example:8443/auth/kurumsal/saml')
    expect(defaultSamlEntityId('nonsense')).toBe('')
  })
})
