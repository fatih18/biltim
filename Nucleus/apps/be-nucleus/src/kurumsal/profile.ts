import { type KurumsalSettings, type ProfileSettings, activeProfile, isKurumsalReady } from './settings'

/** The profile a sign-in runs against: the active one, and only while the switch is on and it is complete. */
export type Resolved = { ok: true; profile: ProfileSettings } | { ok: false; code: 'kurumsal_not_configured' }

export function resolveActive(settings: KurumsalSettings): Resolved {
  if (!isKurumsalReady(settings)) return { ok: false, code: 'kurumsal_not_configured' }
  return { ok: true, profile: activeProfile(settings) }
}

/** The public address of this profile's return endpoint; its scheme decides the cookies' Secure flag. */
export const returnAddress = (profile: ProfileSettings): string =>
  profile.method === 'saml' ? profile.samlAcsUrl : profile.redirectUri
