import { type Handlers, READ_TIMEOUT_MS, type Reading, read } from './reading'

/*
 * The reads of one round, one after another: the requests run one at a time
 * anyway, so each timer then measures its own request and not the queue.
 */

export type Round = {
  readings: Reading[]
  /** Round trip of the first read alone; null when nothing came back. */
  latencyMs: number | null
  /** Resolves when no request of the round is still on its way. */
  settled: Promise<void>
}

/** A read that was not sent. */
export const UNSENT: Reading = { body: null, problem: 'skipped', code: null }

export async function readRound(starts: ((handlers: Handlers) => void)[], timeoutMs = READ_TIMEOUT_MS): Promise<Round> {
  const readings: Reading[] = []
  let latencyMs: number | null = null
  let settled = Promise.resolve()
  let silent = false
  for (const start of starts) {
    // Behind a request that hangs, the rest would only queue up: not sent.
    if (silent) {
      readings.push(UNSENT)
      continue
    }
    const sentAt = performance.now()
    const call = read(start, timeoutMs)
    const reading = await call.shown
    if (readings.length === 0 && reading.code !== null) latencyMs = Math.round(performance.now() - sentAt)
    readings.push(reading)
    settled = call.settled
    silent = reading.problem === 'timeout'
  }
  return { readings, latencyMs, settled }
}
