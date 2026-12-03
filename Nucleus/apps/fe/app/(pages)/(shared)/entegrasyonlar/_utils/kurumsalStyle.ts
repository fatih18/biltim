/* Class strings the corporate SSO cards share, so the section reads as one screen. */

export const CARD = "rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-6";
export const CARD_TITLE = "text-sm font-semibold text-slate-900 dark:text-slate-100";
export const HINT = "text-xs leading-relaxed text-slate-600 dark:text-slate-400";
export const INPUT =
  "w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/30 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-400 dark:focus:ring-sky-400/30";
export const FIELD_INPUT = `h-11 ${INPUT}`;
export const TEXTAREA = `py-2 ${INPUT}`;
export const DANGER =
  "inline-flex h-11 min-w-11 items-center justify-center rounded-lg border border-rose-300 bg-white px-3 text-sm font-semibold text-rose-700 hover:bg-rose-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-rose-900/70 dark:bg-slate-900 dark:text-rose-300 dark:hover:bg-rose-950/40";
export const CHIP =
  "inline-flex h-11 min-w-11 items-center justify-center rounded-full border border-slate-300 bg-white px-3 font-mono text-xs font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800";

export type NoteTone = "problem" | "warn" | "ok";

export const NOTE_TONE: Record<NoteTone, string> = {
  problem: "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200",
  warn: "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200",
  ok: "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-900/70 dark:bg-emerald-950/40 dark:text-emerald-200",
};
