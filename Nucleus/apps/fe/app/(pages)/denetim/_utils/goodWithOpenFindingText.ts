import type { Question } from "../constants";

/*
 * What the form says when "İyi" is chosen on a question that has an open
 * finding (Notlar 30.11, Sayfa 4): not allowed, what to pick instead, and what
 * to do when the problem is really fixed.
 */

export const GOOD_WITH_OPEN_FINDING_REFUSED =
  'Bu soruda kapanmamış bir bulgu var; "İyi" seçilemez. Orta ya da Kötü seçin. Sorun giderildiyse bulgu önce Bulgular ekranında kapatılmalı.';

export function goodWithOpenFindingToast(questions: readonly Pick<Question, "id" | "text">[]): string {
  const list = questions.map((q) => `${q.id}: ${q.text.length > 60 ? `${q.text.slice(0, 60)}…` : q.text}`).join("; ");
  return `Kapanmamış bulgusu olan soruya "İyi" verilemez: ${list}. Orta ya da Kötü seçin; sorun giderildiyse bulgu önce Bulgular ekranında kapatılmalı.`;
}
