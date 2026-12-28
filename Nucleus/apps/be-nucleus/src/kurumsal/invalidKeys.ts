import { ACS_PATH, type ProfileKey, type ProfileSettings, parsedHttpUrl } from './settings'

/*
 * The addresses that are filled in but cannot be used, so the screen can name them:
 * without this a typo only turns "ready" off with nothing listed as missing.
 */
export function invalidProfileKeys(profile: ProfileSettings): ProfileKey[] {
  if (profile.method === 'saml') {
    const acs = profile.samlAcsUrl
    return acs !== '' && parsedHttpUrl(acs)?.pathname !== ACS_PATH ? ['samlAcsUrl'] : []
  }
  const addresses = ['issuer', 'redirectUri', 'authorizationUrl', 'tokenUrl', 'jwksUrl', 'logoutUrl'] as const
  return addresses.filter((key) => profile[key] !== '' && parsedHttpUrl(profile[key]) === null)
}
