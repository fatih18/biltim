/*
 * The notice for answers the server refused while the audit itself went through
 * (online save and offline replay). It names each question (number and the
 * start of its text) so the person knows which answer to look at, e.g. the one
 * the server refuses as "İyi" on a question with an open finding.
 */
import type { Question, Step } from "../constants";
import { photoGapLabel } from "./photoRequired";

/** How one refused answer is named: "1.2 · start of the text"; the bare id when the list no longer knows the question. */
export function refusedAnswerLabel(
  questionId: string,
  questions: readonly Question[],
  steps: readonly Step[],
): string {
  const question = questions.find((q) => q.id === questionId);
  return question ? photoGapLabel(question, steps) : questionId;
}

/** The toast text: how many, which ones, what it means. */
export function refusedAnswersNotice(labels: readonly string[]): string {
  const unique = [...new Set(labels)];
  const which = unique.length > 0 ? `: ${unique.join("; ")}` : "";
  return `${unique.length > 0 ? unique.length : labels.length} soru yanıtı kaydedilemedi${which}. Denetim kaydedildi, ayrıntı için yöneticinize bildirin.`;
}
