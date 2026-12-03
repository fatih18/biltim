import { BROKER_HEADER, loopbackOrigin } from './broker'
import type { FlowDeps } from './flowKit'

/**
 * Step 1 of both methods: nucleus opens its own OAuth round (state + oauth_state cookie) for its
 * `custom` provider. Only this host may ask (gate.ts); the state travels in our sealed flow cookie
 * and comes back when the validated identity is handed to nucleus's callback.
 */
export type NucleusRound = { state: string; cookies: string[] }

export async function openNucleusRound(deps: FlowDeps, brokerSecret: string): Promise<NucleusRound | { status: string }> {
  const origin = loopbackOrigin(deps.env)
  const inner = await deps
    .fetcher(`${origin}/auth/oauth/custom`, { redirect: 'manual', headers: { [BROKER_HEADER]: brokerSecret } })
    .catch(() => null)
  const location = inner?.status === 302 ? inner.headers.get('location') : null
  const state = location ? new URL(location, origin).searchParams.get('state') : null
  const cookies = inner ? inner.headers.getSetCookie() : []
  if (!inner || !state || cookies.length === 0) return { status: inner ? String(inner.status) : 'nothing' }
  return { state, cookies }
}
