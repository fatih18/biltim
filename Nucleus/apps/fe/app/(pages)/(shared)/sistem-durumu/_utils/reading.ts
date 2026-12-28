import type { Json } from './json'

/*
 * One read of one monitoring address. A refusal, a failure and silence are kept
 * apart, so the screen can say which it was instead of drawing an empty system.
 */

export const READ_TIMEOUT_MS = 10_000

export type Problem = 'timeout' | 'skipped' | 'signedOut' | 'forbidden' | 'tooMany' | 'unreachable' | 'server'

/** `body` is the answer, or the refusal's own body when there is a problem. */
export type Reading = { body: Json; problem: Problem | null; code: number | null }

/* Generic, so they fit the handler types of any generated action. */
export type Handlers = {
  onAfterHandle: <T>(data: T) => void
  onErrorHandle: <T>(error: T, code?: number | null) => void
}

/** The bodies came over the wire as JSON; the round trip says so to the type system. */
const toJson = <T>(value: T): Json => JSON.parse(JSON.stringify(value ?? null))

export function problemOf(code: number | null): Problem {
  if (code === null) return 'unreachable'
  if (code === 401) return 'signedOut'
  if (code === 403) return 'forbidden'
  if (code === 429) return 'tooMany'
  return 'server'
}

/*
 * Giving up on the answer does not cancel the request: it keeps its place in
 * Next's one-at-a-time action queue. `shown` is what the screen says, `settled`
 * is when the request really ended.
 */
export type Pending = { shown: Promise<Reading>; settled: Promise<void> }

export function read(start: (handlers: Handlers) => void, timeoutMs = READ_TIMEOUT_MS): Pending {
  let settle = () => {}
  const settled = new Promise<void>((resolve) => {
    settle = resolve
  })
  const shown = new Promise<Reading>((resolve) => {
    const timer = setTimeout(() => resolve({ body: null, problem: 'timeout', code: null }), timeoutMs)
    const done = (reading: Reading) => {
      clearTimeout(timer)
      resolve(reading)
      settle()
    }
    start({
      onAfterHandle: (data) => done({ body: toJson(data), problem: null, code: 200 }),
      onErrorHandle: (error, code = null) => done({ body: toJson(error), problem: problemOf(code), code }),
    })
  })
  return { shown, settled }
}

const REASON: Record<Problem, string> = {
  timeout: `sunucu ${READ_TIMEOUT_MS / 1000} saniyede yanıt vermedi`,
  skipped: 'önceki okuma yanıt vermediği için sırası gelmedi',
  signedOut: 'oturum kapanmış, yeniden giriş yapın',
  forbidden: 'bu hesabın yetkisi yok',
  tooMany: 'kısa sürede çok fazla istek gönderildi',
  unreachable: 'sunucuya ulaşılamadı',
  server: 'sunucu hata verdi',
}

export type Named = { name: string; problem: Problem | null }

const joined = (names: string[]): string =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} ve ${names[names.length - 1]}`

/** One sentence per reason, naming every part that was not read for it. */
export function problemLines(parts: Named[]): string[] {
  const byReason = new Map<Problem, string[]>()
  for (const { name, problem } of parts) {
    if (problem) byReason.set(problem, [...(byReason.get(problem) ?? []), name])
  }
  return [...byReason].map(([problem, names]) => {
    const who = joined(names)
    return `${who.charAt(0).toLocaleUpperCase('tr-TR')}${who.slice(1)} okunamadı: ${REASON[problem]}.`
  })
}
