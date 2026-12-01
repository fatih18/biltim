import { type KeyUserSync, keyUserSyncLog, syncKeyUsers } from './keyUsers'

/**
 * Keeps the derived `godmin` role of the key users (Merkez Ekip) in step with
 * their Merkez Ekip assignment: a person given or stripped of the role on the
 * users screen has the matching nucleus role within a minute (`keyUsers.ts`).
 * Nothing a person does in the app waits for it.
 */

export const KEY_USER_POLL_MS = 60_000

/** Timers as functions that hand back their own canceller, so a test can run them by hand. */
export type KeyUserTimers = { every: (run: () => void, ms: number) => () => void }

const realTimers: KeyUserTimers = {
  every: (run, ms) => {
    const handle = setInterval(run, ms)
    handle.unref()
    return () => clearInterval(handle)
  },
}

export type KeyUserLog = { info: (line: string) => void; error: (line: string) => void }

export type KeyUserWorkerOptions = {
  sync?: () => Promise<KeyUserSync>
  intervalMs?: number
  timers?: KeyUserTimers
  log?: KeyUserLog
}

export type KeyUserTicker = {
  /** One pass now. Null when the previous pass is still running, the ticker was halted or the pass failed. */
  tick: () => Promise<KeyUserSync | null>
  halt: () => void
  /** Settles when no pass is running. Never rejects. */
  settled: () => Promise<void>
}

const consoleLog: KeyUserLog = { info: (line) => console.log(line), error: (line) => console.error(line) }

/** The pass without the timers. A failing pass logs one line and never throws. */
export function createKeyUserTicker(options: KeyUserWorkerOptions = {}): KeyUserTicker {
  const sync = options.sync ?? (() => syncKeyUsers())
  const log = options.log ?? consoleLog
  let running = false
  let halted = false
  let inFlight: Promise<KeyUserSync | null> | null = null

  const pass = async (): Promise<KeyUserSync | null> => {
    try {
      const result = await sync()
      const line = keyUserSyncLog(result)
      if (line) log.info(line)
      return result
    } catch (error) {
      log.error(`[anahtar kullanici] eşitleme başarısız: ${error instanceof Error ? error.message : String(error)}`)
      return null
    } finally {
      running = false
      inFlight = null
    }
  }

  const tick = (): Promise<KeyUserSync | null> => {
    if (running || halted) return Promise.resolve(null)
    running = true
    inFlight = pass()
    return inFlight
  }

  const settled = async (): Promise<void> => {
    await inFlight
  }

  return { tick, halt: () => void (halted = true), settled }
}

type Running = { cancel: () => void; ticker: KeyUserTicker }

let current: Running | null = null

/** Starts the one worker of the process (a second call keeps the first): a pass every minute. */
export function startKeyUserSync(options: KeyUserWorkerOptions = {}): KeyUserTicker {
  if (current) return current.ticker
  const ticker = createKeyUserTicker(options)
  const timers = options.timers ?? realTimers
  const cancel = timers.every(() => void ticker.tick(), options.intervalMs ?? KEY_USER_POLL_MS)
  current = { cancel, ticker }
  return ticker
}

/** Stops the timer and waits for a pass that is writing, so the pool is not closed under it. */
export async function stopKeyUserSync(): Promise<void> {
  if (!current) return
  const { cancel, ticker } = current
  current = null
  cancel()
  ticker.halt()
  await ticker.settled()
}
