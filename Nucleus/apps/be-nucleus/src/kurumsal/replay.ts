/**
 * Single-use memory for the SAML flow: assertion IDs (until the assertion's own NotOnOrAfter) and
 * AuthnRequest IDs (until the flow cookie would have expired). In memory and per process: every
 * entry comes from a response the IdP signed, so nobody can fill it, and a restart only reopens a
 * window the assertion's own validity already closes within minutes.
 */

export type OnceStore = Map<string, number>

const MAX_ENTRIES = 100_000

export const spentAssertions: OnceStore = new Map()
export const spentRequests: OnceStore = new Map()

export function clearReplayStores(): undefined {
  spentAssertions.clear()
  spentRequests.clear()
}

/** True the first time a key is claimed, false for every later claim until `expiresAt` (epoch seconds). */
export function claimOnce(store: OnceStore, key: string, expiresAt: number, now: number): boolean {
  for (const [stored, expires] of store) if (expires <= now) store.delete(stored)
  if (store.has(key) || store.size >= MAX_ENTRIES) return false
  store.set(key, expiresAt)
  return true
}
