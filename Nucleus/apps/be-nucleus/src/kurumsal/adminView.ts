import { isInsecureHttp } from './oidc/safeFetch'
import { certificateFingerprints, buildSpMetadata, parseIdpMetadata } from './saml/metadata'
import { invalidProfileKeys } from './invalidKeys'
import type { KurumsalField, KurumsalStore } from './secretsRead'
import {
  ACS_PATH,
  CALLBACK_PATH,
  DEFAULT_ROLES,
  KURUMSAL_SCOPE,
  PROFILE_IDS,
  type ProfileSettings,
  isKurumsalReady,
  isProfileReady,
  missingProfileKeys,
  profileScope,
} from './settings'

export type IdpView = { ok: boolean; code: string; entityId: string; ssoUrl: string; fingerprints: string[] }

/** What the screen shows about the stored IdP metadata; null when none is stored. */
export function idpView(profile: ProfileSettings): IdpView | null {
  if (profile.samlIdpMetadata === '') return null
  const parsed = parseIdpMetadata(profile.samlIdpMetadata)
  if (!parsed.ok) return { ok: false, code: parsed.code, entityId: '', ssoUrl: '', fingerprints: [] }
  const { idp } = parsed
  return { ok: true, code: 'ok', entityId: idp.entityId, ssoUrl: idp.ssoRedirectUrl, fingerprints: certificateFingerprints(idp) }
}

/** The addresses that are plain http outside this machine. */
export function insecureKeys(profile: ProfileSettings): string[] {
  const checked = { issuer: profile.issuer, authorizationUrl: profile.authorizationUrl, tokenUrl: profile.tokenUrl, jwksUrl: profile.jwksUrl, logoutUrl: profile.logoutUrl }
  return Object.entries(checked).filter(([, value]) => value !== '' && isInsecureHttp(value)).map(([key]) => key)
}

const claimLines = (profile: ProfileSettings): string => profile.requiredClaims.map((rule) => `${rule.claim}=${rule.value}`).join('\n')

function profileView(profile: ProfileSettings, fields: KurumsalField[]): object {
  const idp = profile.method === 'saml' ? idpView(profile) : null
  const missing: string[] = missingProfileKeys(profile)
  if (idp && !idp.ok) missing.push('idpMetadata')
  const samlReady = profile.method !== 'saml' || idp?.ok === true
  return {
    id: profile.id,
    scope: profileScope(profile.id),
    method: profile.method,
    ready: isProfileReady(profile) && samlReady,
    missing,
    invalid: invalidProfileKeys(profile),
    fields,
    effective: {
      scopes: profile.scopes,
      logoutUrl: profile.logoutUrl,
      requireVerifiedEmail: profile.requireVerifiedEmail,
      samlEntityId: profile.samlEntityId,
      userType: profile.userType,
      defaultRole: profile.defaultRole,
      matchClaim: profile.matchClaim,
      matchDomain: profile.matchDomain,
      nameClaim: profile.nameClaim,
      requiredClaims: claimLines(profile),
    },
    insecure: insecureKeys(profile),
    saml: {
      spMetadataXml: profile.samlEntityId !== '' && profile.samlAcsUrl !== '' ? buildSpMetadata({ entityId: profile.samlEntityId, acsUrl: profile.samlAcsUrl }) : '',
      idp,
    },
  }
}

export function settingsView(store: KurumsalStore): object {
  const { settings } = store
  return {
    enabled: settings.enabled,
    activeProfile: settings.activeProfile,
    ready: isKurumsalReady(settings),
    storeAvailable: store.storeAvailable,
    globalScope: KURUMSAL_SCOPE,
    paths: { callback: CALLBACK_PATH, acs: ACS_PATH },
    defaultRoles: [...DEFAULT_ROLES],
    profiles: PROFILE_IDS.map((id) => profileView(settings.profiles[id], store.profileFields[id])),
  }
}
