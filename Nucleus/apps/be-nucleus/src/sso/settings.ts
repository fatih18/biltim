import config from '../../config.json'

/**
 * Microsoft Entra ID (Azure AD) sign-in: which values it needs and where each one comes from.
 *
 * nucleus 0.10.115 runs the whole OAuth flow (`/auth/oauth/microsoft`, its callback, the session
 * and the cookies). What it does not decide is whether the four values are all there: with any of
 * them missing it still answers `/auth/oauth/microsoft`, and without a tenant ID it falls back to
 * Microsoft's multi-tenant "common" authority. So Biltim decides "ready" itself, from the same two
 * tiers nucleus reads at request time: the encrypted store the godmin fills in
 * (`main.nucleus_secrets`, written through `PUT /secrets/:scope/:key`) and, behind it, the
 * environment variables config.json names.
 */

/** The config node nucleus keys the stored values by (`secrets` scope). */
export const SSO_SCOPE = 'authentication.oauth.providers.microsoft'

export const SSO_KEYS = ['clientId', 'clientSecret', 'tenantId', 'redirectUri'] as const

export type SsoKey = (typeof SSO_KEYS)[number]

export type Env = Record<string, string | undefined>

const provider = config.authentication.oauth.providers.microsoft

/** The environment variable config.json names for each value: the fallback tier behind the store. */
export const SSO_ENV_NAMES: Record<SsoKey, string> = {
  clientId: provider.clientId,
  clientSecret: provider.clientSecret,
  tenantId: provider.tenantId,
  redirectUri: provider.redirectUri,
}

/** The OAuth routes nucleus serves for this provider (authorize and callback). */
export const SSO_ROUTE_PREFIX = `/auth/oauth/microsoft`

const filled = (value: string | undefined): boolean => (value ?? '').trim() !== ''

/** The keys that have a value in neither tier. Empty means sign-in can be offered. */
export function missingKeys(stored: ReadonlySet<string>, env: Env): SsoKey[] {
  return SSO_KEYS.filter((key) => !stored.has(key) && !filled(env[SSO_ENV_NAMES[key]]))
}

export function isSsoReady(stored: ReadonlySet<string>, env: Env): boolean {
  return missingKeys(stored, env).length === 0
}
