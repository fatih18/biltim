import { findMailEvents } from '../planEvents/sources'
import { EVENT_TR, type FoundEvent, LOOKED_UP_KINDS, type LookedUpKind } from '../planEvents/types'
import { claimEvent, releaseEvent } from './eventQueries'
import { prepareEventMail } from './planMail'
import { envelope, retryDelayMs, withTimeout } from './sendKit'
import { MAIL_BATCH, MAIL_MAX_ATTEMPTS, MAIL_SEND_TIMEOUT_MS, MAIL_WINDOW_HOURS, type PlanMailDeps } from './types'

/**
 * The mails of the four polled events (`planEvents/sources.ts`): a plan's date
 * changed, an audit sent for approval, an audit waiting for approval edited, a
 * single finding raised outside a plan. Same discipline as the plan mails: the
 * event is taken first, the mail is sent, a failed send gives it back and a
 * later tick tries again, five times at most.
 */
export type EventOutcome = 'sent' | 'nobody' | 'lost' | 'failed'

export type EventCounts = { sent: number; nobody: number; lost: number; failed: number; waiting: number }

const retryKey = (key: string): string => `event:${key}`

/** How long an event with nobody to mail rests before it is looked at again (the bell rests as long). */
export const NOBODY_REST_MS = 10 * 60 * 1000

async function giveBack(kind: LookedUpKind, key: string, people: number, reason: string, deps: PlanMailDeps): Promise<EventOutcome> {
  const available = deps.runtime.isEmailAvailable()
  try {
    const attempts = await releaseEvent(deps.sql, key, available)
    if (!available) {
      deps.log.info(`[mail] ${EVENT_TR[kind]} gönderilemedi, e-posta sağlayıcısı kullanılamıyor: ${key}; hak harcanmadı`)
    } else {
      deps.retryAt.set(retryKey(key), deps.now() + retryDelayMs(attempts))
      const spent = attempts >= MAIL_MAX_ATTEMPTS ? '; haklar bitti, yeniden denenmeyecek' : ''
      deps.log.error(`[mail] ${EVENT_TR[kind]} gönderilemedi: ${key}, ${people} alıcı, deneme ${attempts}/${MAIL_MAX_ATTEMPTS}${spent}. Hata: ${reason}`)
    }
  } catch (error) {
    const why = error instanceof Error ? error.message : String(error)
    deps.log.error(`[mail] ${EVENT_TR[kind]}: ${key} geri verilemedi, bir daha denenmeyecek (${people} alıcı). Gönderim hatası: ${reason}. Geri verme hatası: ${why}`)
  }
  return 'failed'
}

export async function processEvent(kind: LookedUpKind, found: FoundEvent, deps: PlanMailDeps): Promise<EventOutcome> {
  const { sql, runtime, log } = deps
  if (!(await claimEvent(sql, found.sourceKey, kind, found.id, MAIL_MAX_ATTEMPTS))) return 'lost'
  let people = 0
  try {
    const mail = await prepareEventMail(sql, kind, found.id, deps.appUrl)
    if (!mail) {
      log.info(`[mail] ${EVENT_TR[kind]}: ${found.sourceKey} artık yok, atlandı`)
      return 'nobody'
    }
    people = mail.recipients.length
    if (people === 0) {
      const { missing, inactive, noAddress } = mail.skipped
      /*
       * Given back, not settled: a recipient may appear inside the event's window
       * (a Merkez Ekip role granted, a field manager assigned), and the bell for
       * the same event is written then too. No attempt is counted.
       */
      await releaseEvent(sql, found.sourceKey, false)
      deps.retryAt.set(retryKey(found.sourceKey), deps.now() + NOBODY_REST_MS)
      log.info(`[mail] ${EVENT_TR[kind]}: ${found.sourceKey} için posta atılacak kimse yok (hesabı olmayan ${missing}, pasif ${inactive}, adresi olmayan ${noAddress}); pencere içinde yeniden bakılacak`)
      return 'nobody'
    }
    const result = await withTimeout(runtime.sendEmail(envelope(runtime.emailSenderAddress(), mail.recipients, mail.content)), deps.sendTimeoutMs ?? MAIL_SEND_TIMEOUT_MS)
    if (!result.success) return giveBack(kind, found.sourceKey, people, result.error || 'sağlayıcı hata nedenini bildirmedi', deps)
    deps.retryAt.delete(retryKey(found.sourceKey))
    log.info(`[mail] ${EVENT_TR[kind]} gönderildi: ${found.sourceKey}, ${people} alıcı`)
    return 'sent'
  } catch (error) {
    return giveBack(kind, found.sourceKey, people, error instanceof Error ? error.message : String(error), deps)
  }
}

/** One pass over the four events, at most `MAIL_BATCH` per event; the outcomes are added to `counts`. */
export async function runEventMails(deps: PlanMailDeps, counts: EventCounts): Promise<void> {
  for (const kind of LOOKED_UP_KINDS) {
    if (deps.stopped?.()) return
    const resting = [...deps.retryAt.keys()].filter((key) => key.startsWith('event:')).length
    const events = await findMailEvents(deps.sql, kind, MAIL_WINDOW_HOURS, MAIL_BATCH + resting, MAIL_MAX_ATTEMPTS)
    let handled = 0
    for (const found of events) {
      if (handled >= MAIL_BATCH || deps.stopped?.()) break
      if ((deps.retryAt.get(retryKey(found.sourceKey)) ?? 0) > deps.now()) {
        counts.waiting += 1
        continue
      }
      handled += 1
      counts[await processEvent(kind, found, deps)] += 1
    }
  }
}
