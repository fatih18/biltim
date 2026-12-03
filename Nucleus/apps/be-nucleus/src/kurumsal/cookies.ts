import { cookieValue } from '../guards/caller'

/** The flow cookie: state, nonce and PKCE verifier while the browser is at the IdP (10 minutes). */
export const FLOW_COOKIE = 'biltim_kurumsal_flow'
export const FLOW_PATH = '/auth/kurumsal'
export const FLOW_MAX_AGE = 600

/** The sealed id_token kept for the IdP's logout (30 days). */
export const ID_COOKIE = 'biltim_kurumsal_id'
export const ID_PATH = '/'
export const ID_MAX_AGE = 30 * 24 * 60 * 60

/** A sealed id cookie longer than this is not set: browsers drop cookies near 4096 bytes. */
export const ID_COOKIE_MAX_LENGTH = 3800

/** `Secure` only on https: the site may run on plain http, where a Secure cookie would be dropped. */
const secureFlag = (redirectUri: string): string => (redirectUri.startsWith('https://') ? '; Secure' : '')

function build(name: string, value: string, path: string, maxAge: number, redirectUri: string): string {
  return `${name}=${value}; Path=${path}; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secureFlag(redirectUri)}`
}

export const setFlowCookie = (value: string, redirectUri: string): string =>
  build(FLOW_COOKIE, value, FLOW_PATH, FLOW_MAX_AGE, redirectUri)

export const clearFlowCookie = (redirectUri: string): string => build(FLOW_COOKIE, '', FLOW_PATH, 0, redirectUri)

export const setIdCookie = (value: string, redirectUri: string): string =>
  build(ID_COOKIE, value, ID_PATH, ID_MAX_AGE, redirectUri)

export const clearIdCookie = (redirectUri: string): string => build(ID_COOKIE, '', ID_PATH, 0, redirectUri)

/** One cookie of the request; the last duplicate wins, as everywhere in this server. */
export function cookieOf(request: Request, name: string): string | undefined {
  return cookieValue(request.headers.get('cookie'), name)
}

/**
 * The validated SAML identity, from the ACS (a cross-site POST, where the Lax flow cookie is not
 * sent) to the finish step (a same-site GET): sealed, two minutes, readable only under its own path.
 */
export const PENDING_COOKIE = 'biltim_kurumsal_saml'
export const PENDING_PATH = '/auth/kurumsal/saml'
export const PENDING_MAX_AGE = 120

export const setPendingCookie = (value: string, address: string): string =>
  build(PENDING_COOKIE, value, PENDING_PATH, PENDING_MAX_AGE, address)

export const clearPendingCookie = (address: string): string => build(PENDING_COOKIE, '', PENDING_PATH, 0, address)
