import type { Row } from '../db'
import type { Read } from './caller'

/**
 * R72: a question can demand a photo on the findings it raises.
 *
 * `five_s_questions.require_photo` is off for every question until an
 * administrator switches it on. The audit form refuses to save such an answer
 * without a photo, and this is the second door: the moment an audit is SENT
 * (its plan goes `planned` -> `pending_approval` or `completed`) every finding
 * the audit wrote for a photo-demanding question must carry a "before" photo.
 *
 * What it reads is only what the audit left in the database: its findings
 * (`audit_id`, `question_id`, the three `photo_before_*` columns), its answers
 * and the question's flag. An answer rated Orta/Kötü on a question that already
 * had an open finding writes no finding: its photo (today's state) is on the
 * answer row (`photo_before_url`), and an audit whose such answer has none is
 * refused too, as the form refuses to save it. A finding that was never written at all is
 * not "a finding without a photo" and is left to the rules that already cover
 * a failed save. The check runs on the way IN to the sent state only: approving
 * (`completed`) or reading an old audit never re-checks it, so switching the
 * flag on later changes nothing for audits already sent.
 */

/** The plan statuses an audit is "sent" in; entering either from outside is the moment checked. */
const SENT_STATUSES: readonly string[] = ['pending_approval', 'completed']

/**
 * Whether a plan write moves the plan into a sent state for the first time.
 * A `rejected` plan was sent once already, so its resend or approval is not
 * checked: its stored findings may predate the flag, its team cannot add a
 * "before" photo to them (only Merkez Ekip changes one), and the form checks the new findings
 * of a correction itself (a failed photo already holds the resend).
 */
export function entersSentState(storedStatus: string, incomingStatus: string | undefined): boolean {
  if (incomingStatus === undefined || !SENT_STATUSES.includes(incomingStatus)) return false
  return !SENT_STATUSES.includes(storedStatus) && storedStatus !== 'rejected'
}

/**
 * The findings of one audit on photo-demanding questions, with their "before"
 * photo columns. `exists` rather than a join: `external_id` has no unique
 * index, and a duplicated question must not repeat a finding.
 */
export const PHOTO_QUESTION_FINDINGS_SQL = `select f.question_id, f.finding_no,
       f.photo_before_url, f.photo_before_file_id, f.photo_before_files
  from main.five_s_findings f
 where f.audit_id::text = $1
   and coalesce(f.is_active, true)
   and exists (
     select 1 from main.five_s_questions q
      where q.external_id = f.question_id and q.require_photo is true
        and coalesce(q.is_active, true))
 order by f.finding_no`

/**
 * The answers of one audit rated Orta/Kötü on a photo-demanding question that
 * ALREADY had an open finding, with no photo, and that wrote no finding of its
 * own in this audit (an answer that did has its photo on that finding, judged
 * above). Such an answer writes no finding,
 * so its photo (today's state) travels on the answer row itself
 * (`photo_before_url`).
 */
export const PHOTO_QUESTION_OPEN_ANSWERS_SQL = `select a.question_id, a.photo_before_url
  from main.five_s_audit_answers a
 where a.audit_id::text = $1
   and coalesce(a.is_active, true)
   and a.rating in ('medium', 'bad')
   and a.has_open_finding is true
   and coalesce(trim(a.photo_before_url), '') = ''
   and not exists (
     select 1 from main.five_s_findings as nf
      where nf.audit_id::text = a.audit_id::text and nf.question_id = a.question_id
        and coalesce(nf.is_active, true))
   and exists (
     select 1 from main.five_s_questions q
      where q.external_id = a.question_id and q.require_photo is true
        and coalesce(q.is_active, true))
 order by a.question_id`

/**
 * What a jsonb photo column holds once parsed: JSON. A row's cells arrive
 * untyped from node-pg; each one is narrowed with typeof / Array.isArray at the
 * place it is read, so no wider type is needed past that line.
 */
type Json = string | number | boolean | null | Json[] | { [key: string]: Json }

/** The keys that name a file inside a photo entry. */
const PHOTO_KEYS: readonly string[] = ['file_id', 'fileId', 'id', 'url', 'path']

/** A non-blank string. */
const filled = (value: string): boolean => value.trim() !== ''

/** True when the named cell of the row holds a non-blank string (a number, a null or an object is not a name). */
function hasText(row: Row, key: string): boolean {
  const cell = row[key]
  return typeof cell === 'string' && filled(cell)
}

/** One entry of a photo list names a file: a string, or an object with an id, url or path. */
function namesPhoto(item: Json): boolean {
  if (typeof item === 'string') return filled(item)
  if (item === null || typeof item !== 'object' || Array.isArray(item)) return false
  return PHOTO_KEYS.some((key) => hasText(item, key))
}

/** The parsed value of a jsonb column that arrived as text; nothing when it is not JSON. */
function parseJson(text: string): Json | undefined {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

/** The photo list of a finding row: a jsonb array as node-pg hands it over, already parsed or still text. */
function photoListOf(row: Row): Json[] {
  const cell = row.photo_before_files
  const parsed = typeof cell === 'string' ? parseJson(cell) : cell
  return Array.isArray(parsed) ? parsed : []
}

/**
 * True when the finding row carries a "before" photo: a url, a file id, or a
 * photo list with at least one entry that says which file it is. `[{}]` and
 * `[{"file_id":null}]` are not a photo (the same test the closing rule applies
 * to the "after" side).
 */
export function hasBeforePhoto(row: Row): boolean {
  if (hasText(row, 'photo_before_url') || hasText(row, 'photo_before_file_id')) return true
  return photoListOf(row).some(namesPhoto)
}

/**
 * The question ids whose findings lack a photo, each once, in finding order.
 * A row without a `question_id` is not a finding of a question and is ignored.
 */
export function questionsMissingPhoto(rows: readonly Row[]): string[] {
  const ids: string[] = []
  for (const row of rows) {
    const id = typeof row.question_id === 'string' ? row.question_id.trim() : ''
    if (id === '' || hasBeforePhoto(row) || ids.includes(id)) continue
    ids.push(id)
  }
  return ids
}

/**
 * The words that identify this refusal in its text. The API answers with the
 * message only, so the audit form (offline replay, online send) recognises the
 * photo refusal by this phrase: it must stay in the message, and the frontend's
 * photoRefusal.test.ts reads this file to prove it does.
 */
export const PHOTO_REFUSAL_MARKER = 'bulgu fotoğrafı zorunlu olan sorularda'

/** What the sender is told: what is wrong, what it means, what to do. */
export function missingPhotoMessage(questionIds: readonly string[]): string {
  return `Denetim gönderilemedi: ${PHOTO_REFUSAL_MARKER} (${questionIds.join(', ')}) fotoğrafsız bulgu var. Bu sorularda fotoğrafsız bulgu kabul edilmez. Bulguya fotoğraf ekleyin; fotoğraf yüklenemiyorsa Merkez Ekip'e bildirin.`
}

/**
 * The refusal text for an audit about to be sent, or undefined when it may go.
 * An audit with no id, or none of whose findings sit on a photo-demanding
 * question, is never refused.
 */
export async function auditPhotoRefusal(read: Read, auditId: string): Promise<string | undefined> {
  if (auditId === '') return undefined
  const missing = questionsMissingPhoto(await read(PHOTO_QUESTION_FINDINGS_SQL, [auditId]))
  for (const row of await read(PHOTO_QUESTION_OPEN_ANSWERS_SQL, [auditId])) {
    const id = typeof row.question_id === 'string' ? row.question_id.trim() : ''
    if (id !== '' && !hasText(row, 'photo_before_url') && !missing.includes(id)) missing.push(id)
  }
  return missing.length > 0 ? missingPhotoMessage(missing) : undefined
}
