/*
 * R72, queued records made BEFORE answers carried their photo.
 *
 * A record queued by an older build has no `answerPhotoQuestionIds` (the field
 * is absent, not empty). If it holds an Orta/Kötü answer on a photo-demanding
 * question that already had an open finding (and wrote no finding of its own),
 * the server now refuses the plan stamp with 422 AFTER the answers were
 * written. This finds those questions BEFORE anything is posted, so the record
 * is set aside up front with a reason that names them.
 */
import type { Question, Step } from "../constants";
import { photoGapLabel, questionNumber } from "./photoRequired";
import type { AnswerRowPayload } from "./scoring";

/** The answer-row fields the check reads. */
export type LegacyAnswerRow = Pick<AnswerRowPayload, "question_id" | "rating" | "finding_type" | "has_open_finding">;

export type LegacyAnswerPhotoInput = {
  /** The queued record's answer rows. */
  rows: readonly LegacyAnswerRow[] | null | undefined;
  /** The record's own `answerPhotoQuestionIds`; undefined = a record made before the field existed. */
  answerPhotoQuestionIds: readonly string[] | undefined;
  /** The answers that already reached the server (they are not judged again). */
  syncedQuestionIds: readonly string[] | null | undefined;
  /** The questions as read now. */
  questions: readonly Question[];
};

/**
 * The questions of a legacy record whose answer has no photo and needs one:
 * Orta/Kötü, an open finding already there, no finding written by the answer
 * itself, and the question demands a photo as read now. Empty for a record
 * that names its photo questions (the normal replay judges those).
 */
export function legacyAnswerPhotoGaps(input: LegacyAnswerPhotoInput): Question[] {
  if (input.answerPhotoQuestionIds !== undefined) return [];
  const synced = new Set(input.syncedQuestionIds ?? []);
  const gaps: Question[] = [];
  for (const row of input.rows ?? []) {
    if (synced.has(row.question_id)) continue;
    if (row.rating === "good" || !row.has_open_finding || row.finding_type) continue;
    const question = input.questions.find((q) => q.id === row.question_id);
    if (question?.requirePhoto === true) gaps.push(question);
  }
  return gaps;
}

/** What the refused list shows: which questions, what it means, what to do. */
export function legacyAnswerPhotoRefusalText(questions: readonly Question[], steps: readonly Step[]): string {
  const numbers = questions.map((q) => questionNumber(q, steps)).join(", ");
  const subject = questions.length === 1 ? `${numbers} numaralı soruda` : `${numbers} numaralı sorularda`;
  const names = questions.map((q) => photoGapLabel(q, steps)).join("; ");
  return `Fotoğraf eksik: ${subject} açık bir bulgu var ve soru fotoğraf istiyor, ancak bu kayıt fotoğraf istenmeden önce alınmış; sunucu fotoğrafsız cevabı kabul etmez (${names}). Hiçbir şey gönderilmedi. "Kuyruktan çıkar"a basıp denetimi yeniden açın ve bu sorulara fotoğraf ekleyin ya da Merkez Ekip bu sorunun "Fotoğraf Zorunlu" ayarını kapatsın, sonra "Tekrar dene"ye basın.`;
}
