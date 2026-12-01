/*
 * R72, the photo of an answer that writes no finding.
 *
 * On a question that demands a photo and already has an open finding, an
 * Orta/Kötü answer raises no new finding (scoring.ts → requiresNewFinding), so
 * the photo of today's state cannot ride on one. It is stored on the answer
 * row itself (`five_s_audit_answers.photo_before_url`); the server refuses to
 * send an audit whose such answer has none (be-nucleus guards/photoRequired.ts).
 */
import type { UploadedPhotos, UploadedRef } from "./photoFirst";

/** What the answer row stores for its photos: the first upload's url, else its file's /cdn path; undefined when none is usable. */
export function answerPhotoUrl(uploaded: readonly UploadedRef[]): string | undefined {
  for (const up of uploaded) {
    const url = up.fileUrl?.trim();
    if (url) return url;
    const id = up.fileId?.trim();
    if (id) return `/cdn/${id}`;
  }
  return undefined;
}

/** Question id -> the url its answer row stores, for the questions whose photos went up first. */
export function answerPhotoUrls<U extends UploadedRef>(
  byQuestion: ReadonlyMap<string, UploadedPhotos<U>> | undefined,
  questionIds: readonly string[],
): ReadonlyMap<string, string> {
  const urls = new Map<string, string>();
  for (const id of questionIds) {
    const url = answerPhotoUrl(byQuestion?.get(id)?.uploaded ?? []);
    if (url) urls.set(id, url);
  }
  return urls;
}
