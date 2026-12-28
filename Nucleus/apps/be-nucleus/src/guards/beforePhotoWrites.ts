import type { Row } from '../db'
import type { Read } from './caller'
import { QUESTION_DEMANDS_PHOTO_SQL, questionOf } from './findingPhotoRequired'
import { hasBeforePhoto } from './photoRequired'

/**
 * Changing the "before" photos of a saved finding (Notlar 15.12, satır 30).
 *
 * The Bulgular screen and the correction dialog let Merkez Ekip, Super Admin
 * and the godmin swap them. The photo is what the auditor saw, so nobody else
 * changes it: Müdür's table-level claim on findings would otherwise let any
 * request do it (the field manager holds no claim on these columns, and
 * businessRules.ts already refuses an auditor). A write that only repeats the
 * stored photos is not a change; the screen sends both sides when an "after"
 * photo is removed.
 *
 * A question that demands a photo (R72) keeps at least one on its finding.
 */

export const BEFORE_PHOTO_ROLE_MESSAGE =
  'Bulgunun öncesi fotoğrafını yalnız Merkez Ekip veya Super Admin değiştirebilir.'

export function lastBeforePhotoMessage(questionId: string): string {
  return `Son öncesi fotoğraf silinemez: ${questionId} sorusunda fotoğraf zorunlu. Önce yeni fotoğrafı ekleyin, sonra eskisini kaldırın.`
}

export type BeforePhotoWrite = {
  /** The stored finding, `question_id` and the three `photo_before_*` columns included. */
  row: Row
  /** The finding as this write leaves it. */
  next: Row
  /** Whether a photo was added, removed or swapped. */
  changed: boolean
  /** Merkez Ekip, Super Admin or the godmin. */
  mayEdit: boolean
}

export type BeforePhotoRefusal = { message: string; status: 403 | 422 }

export async function beforePhotoRefusal(read: Read, write: BeforePhotoWrite): Promise<BeforePhotoRefusal | undefined> {
  if (!write.changed) return undefined
  if (!write.mayEdit) return { message: BEFORE_PHOTO_ROLE_MESSAGE, status: 403 }
  if (!hasBeforePhoto(write.row) || hasBeforePhoto(write.next)) return undefined
  const questionId = questionOf(write.row)
  if (questionId === '') return undefined
  const demands = await read(QUESTION_DEMANDS_PHOTO_SQL, [questionId])
  return demands.length > 0 ? { message: lastBeforePhotoMessage(questionId), status: 422 } : undefined
}
