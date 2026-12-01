import type { FiveSFindingLite } from "./findingTypes";
import { notGood, type Rating } from "./scoring";

/*
 * After Merkez Ekip saves "Düzenle" on a finding, the in-memory copies the
 * screen reads must show the saved values, not only the findings list:
 *
 * - the correction form opened each answer with the type it was stored with
 *   (the answer row's finding_type); the question's detail kept showing the old
 *   type, and the correction's own save would have written it back over the
 *   edit (page.tsx → submitAuditEdit patches the answer row from this state);
 * - the finding's "Gör" window holds the row it was opened with.
 */

/** The fields of a form answer an edited finding speaks for. */
export type EditableFindingAnswer = {
  findingType: string | null;
  actionToTake?: string | null;
  dueDate?: string;
};

/** What a non-admin team member is told where "Düzenle" would be: who edits findings. */
export const FINDINGS_EDITED_BY_CENTER_NOTE = "Bulguları Merkez Ekip düzenler.";

/** The note shows while an audit is corrected by someone who may not edit its findings. */
export function showsEditNote(correcting: boolean, canEdit: boolean): boolean {
  return correcting && !canEdit;
}

/**
 * The answers with the edited finding's type, action and due date on its
 * question's answer. Only an answer that was already below İyi when the audit
 * was saved is touched (`storedRatingOf`): that answer's finding is the stored
 * one; an answer the correction moved down from İyi holds what the editor is
 * typing for a NEW finding, and an edit of another (closed) finding must not
 * overwrite it. The same object is returned when nothing changes.
 */
export function answersWithEditedFinding<A extends EditableFindingAnswer>(
  answers: Readonly<Record<string, A>>,
  saved: Pick<FiveSFindingLite, "question_id" | "finding_type" | "action_to_take" | "due_date">,
  storedRatingOf: (questionId: string) => Rating | null | undefined,
): Readonly<Record<string, A>> {
  const questionId = saved.question_id?.trim();
  const current = questionId ? answers[questionId] : undefined;
  if (!questionId || !current || !notGood(storedRatingOf(questionId))) return answers;
  return {
    ...answers,
    [questionId]: {
      ...current,
      findingType: saved.finding_type ?? current.findingType,
      actionToTake: saved.action_to_take ?? null,
      dueDate: (saved.due_date ?? "").slice(0, 10),
    },
  };
}

/** The "Gör" window's row after an edit: the saved values when it is the same finding, else unchanged. */
export function activeFindingAfterEdit<F extends { id: string }>(active: F | null, saved: F): F | null {
  return active && active.id === saved.id ? { ...active, ...saved } : active;
}
