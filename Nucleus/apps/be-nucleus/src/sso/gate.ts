import { SSO_ROUTE_PREFIX } from './settings'
import { type StoredKeysReader, readSsoReady, readStoredKeys } from './status'
import type { Env } from './settings'

/** Where the login page reads the reason from (`?error=`), the same place nucleus sends its own OAuth errors. */
export const SSO_NOT_CONFIGURED_LOCATION = '/login?error=sso_not_configured'

const isSsoPath = (pathname: string): boolean =>
  pathname === SSO_ROUTE_PREFIX || pathname.startsWith(`${SSO_ROUTE_PREFIX}/`)

/**
 * Closes `/auth/oauth/microsoft` (and its callback) until all four values are set.
 *
 * nucleus serves the route as soon as the provider is declared in config.json. With the client ID
 * and secret entered but no tenant ID yet, it would send people to Microsoft's multi-tenant
 * "common" authority, so an account from any organisation could try to sign in. The login page
 * already hides the button; this is the server side of that rule, for someone who types the
 * address. Runs in `onRequest`, ahead of nucleus. A refusal is a redirect, like every other OAuth
 * failure, so the browser lands on the login page with the reason.
 */
export async function enforceSsoGate(
  request: Request,
  read: StoredKeysReader = readStoredKeys,
  env: Env = process.env,
): Promise<Response | undefined> {
  if (request.method !== 'GET' || !isSsoPath(new URL(request.url).pathname)) return undefined
  if (await readSsoReady(read, env)) return undefined
  return new Response(null, { status: 302, headers: { Location: SSO_NOT_CONFIGURED_LOCATION } })
}
