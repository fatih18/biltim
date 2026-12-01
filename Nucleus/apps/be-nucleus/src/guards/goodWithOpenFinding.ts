import type { Row } from '../db'
import { sameLocation } from '../routes/locationMatch'
import type { Read } from './caller'

/**
 * Notlar 30.11, Sayfa 4: "bulgu varken kesinlikle iyi seçilip rapor
 * kaydedilmesin".
 *
 * The audit form already refuses "İyi" on a question that has an open finding
 * at the location; this is the same rule at the API, so an offline replay, a
 * correction or a direct call cannot store it either. It judges an answer
 * write (POST, or PUT/PATCH that sets `rating`) whose rating is `good`.
 *
 * "An open finding of this question" is the screens' notion
 * (`mapOpenFindingsByQuestion`): the finding is not closed, is active, names
 * the question in `question_id` (older rows only inside the description, as
 * "Soru ID: X" or "Bağlı Soru: X"), and sits at the audit's location. The
 * location is the audit's `department_name` or the name of its `location_id`,
 * compared to the finding's `location_name` with `sameLocation`.
 *
 * A correction that leaves the stored rating as it is is not judged again: an
 * old "good" next to a later finding must stay correctable (explanation etc.).
 * The answer is 422; the offline queue sets a 422 aside instead of retrying.
 */

export const GOOD_WITH_OPEN_FINDING_MESSAGE =
  'Cevap kaydedilemedi: bu soruda bu lokasyonda açık bir bulgu var, bu yüzden İyi verilemez; Orta ya da Kötü seçin, sorun giderildiyse bulgu önce Bulgular ekranında kapatılmalı.'

export const STORED_ANSWER_SQL = `select audit_id, question_id, rating
  from main.five_s_audit_answers
 where id::text = $1
 limit 1`

export const AUDIT_PLACE_SQL = `select a.department_name, l.name as location_name
  from main.five_s_audits a
  left join main.five_s_locations l on l.id::text = a.location_id::text
 where a.id::text = $1
 limit 1`

/** Open, active findings that name the question in the column or (older rows) in the description. */
export const OPEN_FINDINGS_SQL = `select location_name, question_id, description
  from main.five_s_findings
 where coalesce(is_active, true)
   and coalesce(status, '') <> 'closed'
   and (trim(coalesce(question_id, '')) = $1 or description like '%' || $1 || '%')`

/** A column value as the database layer hands it out. */
type Cell = Row[string]

const text = (value: Cell): string => (typeof value === 'string' ? value.trim() : '')

const isGood = (value: Cell): boolean => text(value).toLowerCase() === 'good'

/** The question a finding is about: the column first, then the description, as on the screens. */
export function findingQuestion(row: Row): string {
  const field = text(row.question_id)
  if (field) return field
  const description = text(row.description)
  return /Soru ID:\s*(\S+)/.exec(description)?.[1] ?? /Bağlı Soru:\s*(\S+)/.exec(description)?.[1] ?? ''
}

export type AnswerWrite = {
  /** The stored answer's id on a PUT/PATCH; empty for a POST. */
  answerId: string
  /** The body, keys already snake_case and ids canonical (the guard's own copy). */
  body: Row
}

/** The refusal text for an answer write that rates a question "good" under an open finding, else undefined. */
export async function goodWithOpenFindingRefusal(read: Read, write: AnswerWrite): Promise<string | undefined> {
  const { answerId, body } = write
  if (!Object.hasOwn(body, 'rating') || !isGood(body.rating)) return undefined

  let questionId = text(body.question_id)
  let auditId = text(body.audit_id)
  if (answerId) {
    const stored = (await read(STORED_ANSWER_SQL, [answerId]))[0]
    if (!stored) return undefined
    if (isGood(stored.rating)) return undefined
    questionId = questionId || text(stored.question_id)
    auditId = auditId || text(stored.audit_id)
  }
  if (!questionId || !auditId) return undefined

  const place = (await read(AUDIT_PLACE_SQL, [auditId]))[0]
  const names = [text(place?.department_name), text(place?.location_name)].filter((name) => name !== '')
  if (names.length === 0) return undefined

  const findings = await read(OPEN_FINDINGS_SQL, [questionId])
  const open = findings.some(
    (finding) =>
      findingQuestion(finding) === questionId &&
      names.some((name) => sameLocation(name, text(finding.location_name)))
  )
  return open ? GOOD_WITH_OPEN_FINDING_MESSAGE : undefined
}
