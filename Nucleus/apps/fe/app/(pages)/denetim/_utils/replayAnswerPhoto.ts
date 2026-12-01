/*
 * R72, the replay of a queued answer that carries its own photo.
 *
 * An Orta/Kötü answer on a photo-demanding question that already has an open
 * finding writes no finding, so its photo (today's state) is posted with the
 * answer row (answerPhoto.ts). Like a finding (replayPhotoGate.ts), the answer
 * is never posted without it: when no photo of the question reached the server
 * the submission is set aside with the reason BEFORE the answer row is written,
 * and the photos skipped for it are released so "Tekrar dene" tries them again.
 */
import type { Question, Step } from "../constants";
import { photoGapLabel } from "./photoRequired";
import { REPLAY_PHOTO_REFUSAL_MARKER, type ReplayPhotoDecision } from "./replayPhotoGate";

export type ReplayAnswerPhotos = {
  /** The question as read now; undefined when the list no longer knows it. */
  question: Question | undefined;
  /** The ids of the photos queued for the answer. */
  queuedPhotoIds: readonly string[];
  /** The ids the replay skipped for good so far. */
  skippedPhotoIds: readonly string[] | undefined;
  /** How many of its photos are on the server now. */
  uploaded: number;
  steps: readonly Step[];
};

/** What the refused list shows for an answer left without its photo: what is wrong, what it means, what to do. */
export function replayAnswerPhotoRefusalText(
  question: Question,
  steps: readonly Step[],
  queuedPhotoCount: number,
): string {
  const name = photoGapLabel(question, steps);
  if (queuedPhotoCount === 0) {
    return `${name}: ${REPLAY_PHOTO_REFUSAL_MARKER} bu sorunun cevabına hiç fotoğraf eklenmemiş, bu yüzden fotoğrafsız cevap gönderilmedi. "Tekrar dene" bir şey değiştirmez; "Kuyruktan çıkar"a basıp denetimi fotoğrafıyla yeniden girin ya da Merkez Ekip bu sorunun "Fotoğraf Zorunlu" ayarını kapatsın.`;
  }
  return `${name}: ${REPLAY_PHOTO_REFUSAL_MARKER} fotoğraf sunucuya yüklenemedi, bu yüzden fotoğrafsız cevap gönderilmedi. Fotoğraflar cihazda duruyor: bağlantıyı kontrol edip "Tekrar dene"ye basın.`;
}

/** Post the answer, or set the submission aside before it is posted. */
export function replayAnswerPhotoDecision(input: ReplayAnswerPhotos): ReplayPhotoDecision {
  const { question } = input;
  if (!question || question.requirePhoto !== true || input.uploaded > 0) return { action: "create" };
  const skipped = new Set(input.skippedPhotoIds ?? []);
  return {
    action: "set_aside",
    reason: replayAnswerPhotoRefusalText(question, input.steps, input.queuedPhotoIds.length),
    releasePhotoIds: input.queuedPhotoIds.filter((id) => skipped.has(id)),
  };
}
