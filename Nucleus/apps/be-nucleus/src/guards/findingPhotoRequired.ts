import type { Row } from '../db'
import type { Read } from './caller'
import { hasBeforePhoto, PHOTO_REFUSAL_MARKER } from './photoRequired'

/**
 * R72, the door at the finding itself (Notlar 30.11, satır 72: "Fotoğraf
 * zorunlu olsun yapıldı. Fotoğraf olmadan kayıt yapıldı. Herhangi bir hata
 * vermedi.").
 *
 * photoRequired.ts checks an audit's findings when the audit is sent. A
 * finding written any other way — a single finding linked to the question,
 * the offline queue's replay, a correction, the API directly — was checked by
 * the form only. Every path writes the "before" photo into the finding row it
 * POSTs (the photos are uploaded first), so the rule can be applied to the
 * row on its way in: a new finding on a question that demands a photo must
 * carry one. A finding with no question (a standalone single finding) is not
 * a finding of a question and is never refused here.
 *
 * The answer is 422 with PHOTO_REFUSAL_MARKER in the text: the offline queue
 * treats 422 as a refusal and sets the record aside instead of retrying it.
 */

export const QUESTION_DEMANDS_PHOTO_SQL = `select 1 as demands
  from main.five_s_questions
 where external_id = $1 and require_photo is true
   and coalesce(is_active, true)
 limit 1`

/** The question a new finding names, trimmed; "" when it names none. */
export function questionOf(body: Row): string {
  const id = body.question_id
  return typeof id === 'string' ? id.trim() : ''
}

export function findingPhotoMessage(questionId: string): string {
  return `Bulgu kaydedilemedi: ${PHOTO_REFUSAL_MARKER} (${questionId}) fotoğrafsız bulgu kabul edilmez. Bulguya "Öncesi Fotoğraf" ekleyip tekrar kaydedin; fotoğraf yüklenemiyorsa Merkez Ekip'e bildirin.`
}

/** The refusal text for a finding about to be created, or undefined when it may be written. */
export async function findingCreatePhotoRefusal(read: Read, body: Row): Promise<string | undefined> {
  const questionId = questionOf(body)
  if (questionId === '' || hasBeforePhoto(body)) return undefined
  const rows = await read(QUESTION_DEMANDS_PHOTO_SQL, [questionId])
  return rows.length > 0 ? findingPhotoMessage(questionId) : undefined
}
