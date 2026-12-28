import type { ListRow } from '@/app/_utils/readAllPages'
import type { ScoreBody } from './auditRecord'

/*
 * A save that was cut off after its audit row reached the server (the page
 * closed, the browser died) goes on from there.
 *
 * The server keeps one audit per plan (be-nucleus guards/oneAuditPerPlan.ts), so
 * the next save of the same person would be refused with nothing on screen to
 * finish the first one. The submission id is therefore written to the offline
 * database BEFORE the audit is posted and presented again by the next save: the
 * server recognises its own audit, and only what is missing is sent.
 */

export type PendingSend = { planId: string; submissionId: string }

/** The key-value table the record lives in; injected so the logic is testable without a browser. */
export type PendingSendStore = {
  read: (key: string) => Promise<Partial<PendingSend> | null>
  write: (key: string, value: PendingSend) => Promise<void>
  remove: (key: string) => Promise<void>
}

export const pendingSendKey = (planId: string): string => `pending-send:${planId}`

/** The id an earlier, unfinished save of this plan presented, or null. */
export async function recallPendingSend(store: PendingSendStore, planId: string): Promise<string | null> {
  try {
    const stored = await store.read(pendingSendKey(planId))
    return stored?.planId === planId && stored.submissionId ? stored.submissionId : null
  } catch {
    return null
  }
}

/** A store that cannot be written only loses the way back; it never stops a save. */
export async function rememberPendingSend(store: PendingSendStore, pending: PendingSend): Promise<void> {
  try {
    await store.write(pendingSendKey(pending.planId), pending)
  } catch (err) {
    console.warn('pending send not remembered', err)
  }
}

export async function forgetPendingSend(store: PendingSendStore, planId: string): Promise<void> {
  try {
    await store.remove(pendingSendKey(planId))
  } catch (err) {
    console.warn('pending send not forgotten', err)
  }
}

/** What the first attempt left on the server. */
export type SentParts = { audit: ListRow; answers: readonly ListRow[]; findings: readonly ListRow[] }

/** The question ids that already have their row; the save skips them. */
export type AlreadySent = { answers: ReadonlySet<string>; findings: ReadonlySet<string> }

const NOTHING_SENT: AlreadySent = { answers: new Set(), findings: new Set() }
export const nothingSent = (): AlreadySent => NOTHING_SENT

const SCORES = ['total_score', 'score_s1', 'score_s2', 'score_s3', 'score_s4', 'score_s5'] as const

const questionIdOf = (row: ListRow): string => String(row.question_id ?? row.questionId ?? '')

const questionIdsOf = (rows: readonly ListRow[]): Set<string> => new Set(rows.map(questionIdOf).filter(Boolean))

/**
 * What is already there, or null when the form no longer says what was sent:
 * the audit row's scores and the saved answers cannot be changed by the person
 * sending it, so going on would file answers that do not add up to the score.
 */
export function alreadySentOf(
  sent: SentParts,
  now: { scoreBody: ScoreBody; ratings: ReadonlyMap<string, string | null> }
): AlreadySent | null {
  const sameScores = SCORES.every((key) => Math.abs(Number(sent.audit[key] ?? 0) - Number(now.scoreBody[key])) < 0.005)
  const sameAnswers = sent.answers.every((row) => now.ratings.get(questionIdOf(row)) === row.rating)
  if (!sameScores || !sameAnswers) return null
  return { answers: questionIdsOf(sent.answers), findings: questionIdsOf(sent.findings) }
}

export function changedSinceSentText(audit: ListRow): string {
  const total = Number(audit.total_score ?? 0).toFixed(2)
  return `Bu denetimin ilk gönderimi yarıda kalmış ve ${total} puanla kaydedilmiş. Formdaki yanıtlar o zamankinden farklı, bu yüzden gönderilmedi. Yanıtları ilk hâline getirip yeniden kaydedin ya da Merkez Ekibe bildirin.`
}

export const SENT_PARTS_UNREADABLE =
  'Bu denetimin ilk gönderimi yarıda kalmış; kaydedilen kısmı okunamadı. Formdaki bilgiler duruyor, biraz sonra yeniden kaydedin.'
