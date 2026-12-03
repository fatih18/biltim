import type { Env } from '../serverOptions'
import { BROKER_HEADER } from './broker'
import { BROKER_SECRET_LABEL, derivedSecret, sameText } from './seal'

/** Where a visitor who typed the raw nucleus address is sent instead. */
export const KURUMSAL_START_LOCATION = '/auth/kurumsal/start'

/**
 * Closes nucleus's own `/auth/oauth/custom` to the browser.
 *
 * That route would start nucleus's authorize step with no IdP session behind it. Only the host's
 * own call (flow.ts, step 1) may reach it, and it proves itself with the broker header. Anybody
 * else is sent to the real start. The callback needs nucleus's state cookie and a sealed code, so
 * it is left alone, as is every other request. Runs in `onRequest`, ahead of nucleus.
 */
export async function enforceKurumsalGate(request: Request, env: Env = process.env): Promise<Response | undefined> {
  if (request.method !== 'GET' || new URL(request.url).pathname !== '/auth/oauth/custom') return undefined
  const secret = derivedSecret(env, BROKER_SECRET_LABEL)
  const sent = request.headers.get(BROKER_HEADER) ?? ''
  if (secret !== undefined && sent !== '' && sameText(sent, secret)) return undefined
  return new Response(null, { status: 302, headers: { Location: KURUMSAL_START_LOCATION } })
}
