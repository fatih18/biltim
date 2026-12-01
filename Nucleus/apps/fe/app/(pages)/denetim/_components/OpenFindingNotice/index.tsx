import type { Rating } from "../../_utils/scoring";

type OpenFindingNoticeProps = {
  /** The question's open findings by number ("#7"), see singleFinding.ts → openFindingsFor. */
  labels: readonly string[];
  rating: Rating | null | undefined;
  /** The question demands a photo: an Orta/Kötü answer on it carries one of today's state (answerPhoto.ts). */
  photoRequired?: boolean;
};

/*
 * What the audit form says on a question that already has an open finding:
 * which finding it is, what that means for the answer, and what to do.
 * Orta/Kötü needs neither new finding details nor an explanation (the open
 * one is the finding); İyi is refused while the finding is open (Notlar 30.11,
 * Sayfa 4 and 8).
 */
function hintFor(rating: Rating | null | undefined, photoRequired: boolean): string {
  if (rating === "good") {
    return "Bu soruda kapanmamış bulgu var; İyi seçilemez. Orta ya da Kötü seçin. Sorun giderildiyse bulgu önce Bulgular ekranında kapatılmalı.";
  }
  if (rating === "medium" || rating === "bad") {
    return photoRequired
      ? "Bu soru zaten açık bir bulguya bağlı: bulgu detayı ve açıklama istenmez, ikinci bir bulgu açılmaz. Bu soruda fotoğraf zorunlu: bugünkü durumu gösteren en az bir fotoğraf ekleyin."
      : "Bu soru zaten açık bir bulguya bağlı: bulgu detayı ve açıklama istenmez, ikinci bir bulgu açılmaz.";
  }
  return "Bu soruya bağlı açık bir bulgu var: İyi seçilemez. Orta ya da Kötü seçerseniz bulgu detayı ve açıklama gerekmez.";
}

export function OpenFindingNotice({ labels, rating, photoRequired = false }: OpenFindingNoticeProps) {
  if (labels.length === 0) return null;
  return (
    <span className="mt-1 block">
      <span
        className="inline-flex items-center rounded-sm bg-amber-500/20 px-1.5 py-0.5 text-[11px] font-semibold text-amber-900 ring-1 ring-amber-500/40 dark:bg-amber-400/15 dark:text-amber-300 dark:ring-amber-400/40"
        title="Bu soruya bağlı henüz kapanmamış bulgu var"
      >
        ⚠ Açık bulgu {labels.join(", ")}
      </span>
      <span className="mt-1 block text-[11px] text-slate-700 dark:text-slate-300">{hintFor(rating, photoRequired)}</span>
    </span>
  );
}
