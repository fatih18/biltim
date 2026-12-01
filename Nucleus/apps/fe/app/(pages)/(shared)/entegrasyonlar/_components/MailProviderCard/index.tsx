"use client";

import { Check, ChevronDown } from "lucide-react";
import type { MailProviderDef } from "../../_utils/mailProviders";

type MailProviderCardProps = {
  def: MailProviderDef;
  /** This provider is the one that is switched on. */
  active: boolean;
  /** Its form is open below the cards. */
  expanded: boolean;
  onToggle: () => void;
};

/*
 * One mail provider to pick. Pressing it only opens its form; switching
 * sending to it is a labelled button inside the form, so a press can never
 * redirect the customer's mail by accident.
 */
export function MailProviderCard({ def, active, expanded, onToggle }: MailProviderCardProps) {
  const frame = active
    ? "border-emerald-400 bg-emerald-50 dark:border-emerald-700 dark:bg-emerald-950/30"
    : expanded
      ? "border-sky-400 bg-sky-50 dark:border-sky-600 dark:bg-sky-950/30"
      : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700 dark:hover:bg-slate-800/60";
  const mark = active
    ? "bg-emerald-700 text-white dark:bg-emerald-500 dark:text-slate-950"
    : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200";

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={expanded}
      className={`flex min-h-11 w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 sm:p-4 ${frame}`}
    >
      <span className={`grid size-9 shrink-0 place-items-center rounded-lg text-sm font-bold ${mark}`} aria-hidden="true">
        {active ? <Check className="size-[18px]" /> : def.mark}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-1.5">
          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{def.title}</span>
          {active ? (
            <span className="rounded-full border border-emerald-300 bg-white px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              gönderiyor
            </span>
          ) : null}
        </span>
        <span className="mt-0.5 block text-xs leading-relaxed text-slate-600 dark:text-slate-400">{def.subtitle}</span>
      </span>
      <ChevronDown
        aria-hidden="true"
        className={`mt-0.5 size-4 shrink-0 text-slate-500 transition-transform dark:text-slate-400 ${expanded ? "rotate-180" : ""}`}
      />
    </button>
  );
}
