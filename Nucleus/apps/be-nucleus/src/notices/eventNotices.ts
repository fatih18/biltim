import { findBellEvents } from '../planEvents/sources'
import { BELL_TYPE, EVENT_TR, type FoundEvent, LOOKED_UP_KINDS, type LookedUpKind } from '../planEvents/types'
import { prepareEventNotice } from './prepare'
import { writeNotices } from './queries'
import { NOTICE_BATCH, NOTICE_RETRY_MS, NOTICE_WINDOW_HOURS, type NoticeDeps } from './types'
import type { NoticeOutcome } from './process'

/**
 * The bell for the four polled events (`planEvents/sources.ts`): a plan's date
 * changed, an audit sent for approval, an audit waiting for approval edited, a
 * single finding raised outside a plan. The notification's `source` is the
 * event key (`<prefix>:<plan or finding id>`), which is also what keeps a second
 * tick, a restart and a second backend from writing it twice.
 */
export async function processEventNotice(
  kind: LookedUpKind,
  found: FoundEvent,
  deps: Pick<NoticeDeps, 'sql' | 'transaction'>
): Promise<{ outcome: NoticeOutcome; added: number }> {
  const prepared = await prepareEventNotice(deps.sql, kind, found.id)
  if (!prepared) return { outcome: 'gone', added: 0 }
  if (prepared.recipients.length === 0) return { outcome: 'nobody', added: 0 }
  const added = await writeNotices(deps.transaction, {
    recipients: prepared.recipients,
    title: prepared.title,
    body: prepared.body,
    type: BELL_TYPE[kind],
    source: found.sourceKey,
  })
  return { outcome: added > 0 ? 'written' : 'already', added }
}

export type EventNoticeCounts = { plans: number; added: number; nobody: number; failed: number; resting: number }

const restKey = (found: FoundEvent): string => `event:${found.sourceKey}`

/**
 * One pass over the four events, at most `NOTICE_BATCH` in all. An event nobody
 * can be told about, or one that failed, rests for `NOTICE_RETRY_MS`. A failing
 * lookup costs its own event kind only. Answers the first error text, if any.
 */
export async function runEventNotices(deps: NoticeDeps, counts: EventNoticeCounts, at: number): Promise<string> {
  let firstError = ''
  let taken = 0
  for (const kind of LOOKED_UP_KINDS) {
    if (deps.stopped?.() || taken >= NOTICE_BATCH) break
    let events: FoundEvent[] = []
    try {
      const resting = [...deps.resting.keys()].filter((key) => key.startsWith('event:')).length
      events = await findBellEvents(deps.sql, kind, NOTICE_WINDOW_HOURS, NOTICE_BATCH + resting)
    } catch (error) {
      counts.failed += 1
      firstError ||= error instanceof Error ? error.message : String(error)
      continue
    }
    for (const found of events) {
      if (deps.stopped?.() || taken >= NOTICE_BATCH) break
      const key = restKey(found)
      const restedAt = deps.resting.get(key)
      if (restedAt !== undefined && at - restedAt < NOTICE_RETRY_MS) {
        counts.resting += 1
        continue
      }
      taken += 1
      counts.plans += 1
      try {
        const { outcome, added } = await processEventNotice(kind, found, deps)
        counts.added += added
        if (outcome === 'nobody') {
          counts.nobody += 1
          if (restedAt === undefined) deps.log.info(`[bildirim] ${EVENT_TR[kind]}: ${found.sourceKey} için bildirim yazılacak kimse yok; ${Math.round(NOTICE_RETRY_MS / 60_000)} dakikada bir yeniden bakılır`)
        }
        if (outcome === 'nobody' || outcome === 'gone') deps.resting.set(key, at)
      } catch (error) {
        counts.failed += 1
        deps.resting.set(key, at)
        firstError ||= error instanceof Error ? error.message : String(error)
      }
    }
  }
  return firstError
}
