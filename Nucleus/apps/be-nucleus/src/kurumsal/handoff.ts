import { BROKER_LABEL, derivedSecret, seal } from './seal'
import { type FlowDeps, redirectWith, refuse } from './flowKit'
import type { Identity } from './identity'
import { returnAddress } from './profile'
import type { ProfileSettings } from './settings'

/** The sealed code nucleus's callback accepts is good for one minute. */
const CODE_TTL_SECONDS = 60

/**
 * Last step of both methods: the identity is proven. External mode opens the account now (only
 * here, after every check), then the browser goes to nucleus's own callback with a sealed one-shot
 * code; nucleus asks the broker (brokerRoutes.ts) who it belongs to and opens the session.
 */
export async function handOver(input: {
  identity: Identity
  profile: ProfileSettings
  nucleusState: string
  deps: FlowDeps
  cookies: string[]
}): Promise<Response> {
  const { identity, profile, deps } = input
  const address = returnAddress(profile)
  const brokerSecret = derivedSecret(deps.env, BROKER_LABEL)
  if (!brokerSecret) return refuse('kurumsal_not_configured', 'the broker secret cannot be derived', address)
  if (profile.userType === 'external') {
    const account = await deps.ensure({ email: identity.email, name: identity.name, defaultRole: profile.defaultRole })
    if (account === 'failed') return refuse('kurumsal_account', 'the account could not be opened', address)
    if (account === 'privileged') {
      return refuse('kurumsal_account_privileged', 'an external sign-in may not enter an account with a staff role', address)
    }
  }
  const code = await seal(JSON.stringify({ kind: 'code', ...identity }), brokerSecret, CODE_TTL_SECONDS, deps.now())
  const next = `/auth/oauth/custom/callback?code=${encodeURIComponent(code)}&state=${encodeURIComponent(input.nucleusState)}`
  return redirectWith(next, input.cookies)
}
