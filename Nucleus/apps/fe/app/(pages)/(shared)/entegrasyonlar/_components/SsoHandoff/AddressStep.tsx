"use client";

import { useId } from "react";
import type { HandoffPlan } from "../../_utils/ssoHandoff";
import { SECONDARY, TONE_CLASS, VERDICT_TEXT } from "../../_utils/ssoHandoffText";

type Props = {
  address: string;
  browserOrigin: string;
  plan: HandoffPlan;
  onChange: (value: string) => void;
};

/* Step 1: the address the users open, and what it means for Microsoft. */
export function AddressStep({ address, browserOrigin, plan, onChange }: Props) {
  const inputId = useId();
  const verdict = VERDICT_TEXT[plan.verdict];
  const tone = TONE_CLASS[verdict.tone];

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={inputId} className="text-sm font-semibold text-slate-900 dark:text-slate-100">
        1. Kullanıcıların siteyi açtığı adres
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id={inputId}
          type="text"
          value={address}
          onChange={(event) => onChange(event.target.value)}
          autoComplete="off"
          spellCheck={false}
          className="h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/30 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-sky-400 dark:focus:ring-sky-400/30 sm:flex-1"
        />
        {address !== browserOrigin ? (
          <button type="button" onClick={() => onChange(browserOrigin)} className={SECONDARY}>
            Bu tarayıcının adresi
          </button>
        ) : null}
      </div>
      <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
        Bu sayfa şu an <span className="font-mono">{browserOrigin}</span> adresinden açık. Site bir alan adı ve https alınca o adresi yazın.
      </p>
      <div role="status" className={`rounded-lg border px-3 py-2 ${tone.box}`}>
        <p className={`text-xs font-semibold sm:text-sm ${tone.title}`}>{verdict.headline}</p>
        <p className={`mt-0.5 text-xs leading-relaxed ${tone.text}`}>{verdict.detail}</p>
      </div>
    </div>
  );
}
