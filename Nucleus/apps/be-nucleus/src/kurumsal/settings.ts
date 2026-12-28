import { type ClaimRule, isForbiddenClaim, parseClaimRules } from './claimRules'

/**
 * Corporate sign-in ("Kurumsal SSO"): the values the customer enters on the Entegrasyonlar screen,
 * as three environment profiles (test, preprod, prod) with one global switch and an active profile.
 */

export type { ClaimRule }

/** Global scope: `enabled` and `activeProfile`. Each profile lives in `${KURUMSAL_SCOPE}.<id>`. */
export const KURUMSAL_SCOPE = 'biltim.kurumsalSso'

export const PROFILE_IDS = ['test', 'preprod', 'prod'] as const
export type ProfileId = (typeof PROFILE_IDS)[number]

export const profileScope = (id: ProfileId): string => `${KURUMSAL_SCOPE}.${id}`

export const GLOBAL_KEYS = ['enabled', 'activeProfile'] as const

export const PROFILE_KEYS = [
  'method',
  'issuer',
  'clientId',
  'clientSecret',
  'redirectUri',
  'scopes',
  'logoutUrl',
  'requireVerifiedEmail',
  'authorizationUrl',
  'tokenUrl',
  'jwksUrl',
  'samlEntityId',
  'samlAcsUrl',
  'samlIdpMetadata',
  'userType',
  'defaultRole',
  'matchClaim',
  'matchDomain',
  'nameClaim',
  'requiredClaims',
] as const
export type ProfileKey = (typeof PROFILE_KEYS)[number]

export type Method = 'oidc' | 'saml'
export type UserType = 'internal' | 'external'

export type ProfileSettings = {
  id: ProfileId
  method: Method
  issuer: string
  clientId: string
  clientSecret: string
  redirectUri: string
  scopes: string
  logoutUrl: string
  requireVerifiedEmail: boolean
  authorizationUrl: string
  tokenUrl: string
  jwksUrl: string
  samlEntityId: string
  samlAcsUrl: string
  samlIdpMetadata: string
  userType: UserType
  defaultRole: string
  matchClaim: string
  matchDomain: string
  nameClaim: string
  requiredClaims: ClaimRule[]
}

export type KurumsalSettings = {
  enabled: boolean
  activeProfile: ProfileId
  profiles: Record<ProfileId, ProfileSettings>
}

export const CALLBACK_PATH = '/auth/kurumsal/callback'
export const ACS_PATH = '/auth/kurumsal/saml/acs'
export const DEFAULT_SCOPES = 'openid profile email'
export const DEFAULT_ROLES = ['Auditor', 'Field Manager'] as const

const BARE_DOMAIN = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/

export const isProfileId = (value: string): value is ProfileId => PROFILE_IDS.some((id) => id === value)

export function parsedHttpUrl(text: string): URL | null {
  try {
    const url = new URL(text)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url : null
  } catch {
    return null
  }
}

const isHttpUrl = (text: string): boolean => parsedHttpUrl(text) !== null

/** The customer's documented logout address: `${idp_base_url}/idp/logout`. Empty when the issuer is no http(s) URL. */
export function defaultLogoutUrl(issuer: string): string {
  return isHttpUrl(issuer) ? new URL('/idp/logout', issuer).href : ''
}

/** Origin of the ACS URL plus '/auth/kurumsal/saml'; '' when it is no http(s) URL. */
export function defaultSamlEntityId(samlAcsUrl: string): string {
  const url = parsedHttpUrl(samlAcsUrl)
  return url ? `${url.origin}/auth/kurumsal/saml` : ''
}

function scopesFrom(text: string): string {
  const parts = (text === '' ? DEFAULT_SCOPES : text).split(/\s+/).filter((part) => part !== '')
  return parts.includes('openid') ? parts.join(' ') : ['openid', ...parts].join(' ')
}

function domainFrom(text: string): string {
  const domain = text.replace(/^@/, '').toLowerCase()
  return BARE_DOMAIN.test(domain) ? domain : ''
}

function roleFrom(text: string): string {
  return DEFAULT_ROLES.find((role) => role.toLowerCase() === text.toLowerCase()) ?? ''
}

export function profileFrom(id: ProfileId, values: ReadonlyMap<string, string>): ProfileSettings {
  const text = (key: ProfileKey): string => (values.get(key) ?? '').trim()
  const method: Method = text('method') === 'saml' ? 'saml' : 'oidc'
  const issuer = text('issuer')
  const samlAcsUrl = text('samlAcsUrl')
  const claim = (key: 'matchClaim' | 'nameClaim', fallback: string): string => {
    const value = text(key)
    return value === '' || isForbiddenClaim(value) ? fallback : value
  }
  return {
    id,
    method,
    issuer,
    clientId: text('clientId'),
    clientSecret: text('clientSecret'),
    redirectUri: text('redirectUri'),
    scopes: scopesFrom(text('scopes')),
    logoutUrl: text('logoutUrl') || defaultLogoutUrl(issuer),
    requireVerifiedEmail: text('requireVerifiedEmail') !== 'false',
    authorizationUrl: text('authorizationUrl'),
    tokenUrl: text('tokenUrl'),
    jwksUrl: text('jwksUrl'),
    samlEntityId: text('samlEntityId') || defaultSamlEntityId(samlAcsUrl),
    samlAcsUrl,
    samlIdpMetadata: (values.get('samlIdpMetadata') ?? '').trim(),
    userType: text('userType') === 'external' ? 'external' : 'internal',
    defaultRole: roleFrom(text('defaultRole')),
    matchClaim: claim('matchClaim', method === 'saml' ? 'NameID' : 'email'),
    matchDomain: domainFrom(text('matchDomain')),
    nameClaim: claim('nameClaim', ''),
    requiredClaims: parseClaimRules(values.get('requiredClaims') ?? ''),
  }
}

export function settingsFrom(
  global: ReadonlyMap<string, string>,
  profiles: ReadonlyMap<ProfileId, ReadonlyMap<string, string>>,
): KurumsalSettings {
  const active = (global.get('activeProfile') ?? '').trim()
  const none: ReadonlyMap<string, string> = new Map()
  return {
    enabled: (global.get('enabled') ?? '').trim() === 'true',
    activeProfile: isProfileId(active) ? active : 'test',
    profiles: {
      test: profileFrom('test', profiles.get('test') ?? none),
      preprod: profileFrom('preprod', profiles.get('preprod') ?? none),
      prod: profileFrom('prod', profiles.get('prod') ?? none),
    },
  }
}

export function activeProfile(settings: KurumsalSettings): ProfileSettings {
  return settings.profiles[settings.activeProfile]
}

export function missingProfileKeys(profile: ProfileSettings): ProfileKey[] {
  const required: ProfileKey[] =
    profile.method === 'saml' ? ['samlAcsUrl', 'samlIdpMetadata'] : ['issuer', 'clientId', 'clientSecret', 'redirectUri']
  return required.filter((key) => profile[key] === '')
}

export function isProfileReady(profile: ProfileSettings): boolean {
  if (missingProfileKeys(profile).length > 0) return false
  if (profile.method === 'saml') return parsedHttpUrl(profile.samlAcsUrl)?.pathname === ACS_PATH
  return isHttpUrl(profile.issuer) && isHttpUrl(profile.redirectUri)
}

export function missingKurumsalKeys(settings: KurumsalSettings): ProfileKey[] {
  return missingProfileKeys(activeProfile(settings))
}

export function isKurumsalReady(settings: KurumsalSettings): boolean {
  return settings.enabled && isProfileReady(activeProfile(settings))
}
