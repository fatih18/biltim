import type { SlotSource } from "../../_utils/secretSlots";
import { SOURCE_TEXT } from "../../_utils/slotText";

const TONE: Record<SlotSource, string> = {
  db: "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900/70 dark:bg-emerald-950/40 dark:text-emerald-300",
  env: "border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-900/70 dark:bg-sky-950/40 dark:text-sky-300",
  literal: "border-slate-300 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300",
  missing: "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-300",
};

/** Where the value in use comes from. */
export function SourceBadge({ source }: { source: SlotSource }) {
  return (
    <span className={`inline-flex w-fit items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${TONE[source]}`}>
      {SOURCE_TEXT[source]}
    </span>
  );
}
