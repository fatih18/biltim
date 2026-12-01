import type { MailStateText, MailStateTone } from "../../_utils/mailText";

const TONE: Record<MailStateTone, { box: string; headline: string; detail: string }> = {
  on: {
    box: "border-emerald-300 bg-emerald-50 dark:border-emerald-900/70 dark:bg-emerald-950/30",
    headline: "text-emerald-900 dark:text-emerald-200",
    detail: "text-emerald-800 dark:text-emerald-300",
  },
  off: {
    box: "border-amber-300 bg-amber-50 dark:border-amber-900/70 dark:bg-amber-950/30",
    headline: "text-amber-900 dark:text-amber-200",
    detail: "text-amber-800 dark:text-amber-300",
  },
  problem: {
    box: "border-rose-300 bg-rose-50 dark:border-rose-900/70 dark:bg-rose-950/30",
    headline: "text-rose-900 dark:text-rose-200",
    detail: "text-rose-800 dark:text-rose-300",
  },
};

/** Whether mail goes out now, through which account, and what to do when it does not. */
export function MailStateBox({ text }: { text: MailStateText }) {
  const tone = TONE[text.tone];
  return (
    <section aria-label="E-posta gönderimi durumu" className={`rounded-xl border p-4 sm:p-5 ${tone.box}`}>
      <h3 className={`break-words text-sm font-semibold sm:text-base ${tone.headline}`}>{text.headline}</h3>
      <p className={`mt-1 text-xs leading-relaxed sm:text-sm ${tone.detail}`}>{text.detail}</p>
    </section>
  );
}
