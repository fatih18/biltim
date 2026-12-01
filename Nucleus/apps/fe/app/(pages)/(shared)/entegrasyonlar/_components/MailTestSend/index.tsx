"use client";

import { type FormEvent, useId, useState } from "react";
import { useGenericApiActions } from "@/app/_hooks/UseNucleusApi";
import { MAIL_TEST_TEXT } from "../../_utils/mailText";
import { readTestResult } from "../../_utils/testResult";

/*
 * "Test e-postası gönder": the server sends a real message through the provider
 * that is switched on (POST /secrets/test, target "email"), so the account is
 * proven end to end before a plan mail depends on it. The result is read from
 * the action's own state; the recipient sent is kept to name it in the answer.
 */
export function MailTestSend({ disabled }: { disabled: boolean }) {
  const actions = useGenericApiActions();
  const action = actions.MAIL_SEND_TEST;
  const [recipient, setRecipient] = useState("");
  const [sentTo, setSentTo] = useState("");
  const inputId = useId();
  const pending = action?.state?.isPending === true;
  const view = pending ? null : readTestResult(action?.state?.data);
  const failedRequest = !pending && !view && action?.state?.error != null;

  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const to = recipient.trim();
    if (!to || pending) return;
    setSentTo(to);
    action?.start({ payload: { target: "email", recipient: to } });
  };

  const tone = view?.ok
    ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-900/70 dark:bg-emerald-950/40 dark:text-emerald-200"
    : "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200";

  return (
    <div className="flex flex-col gap-3">
      <form onSubmit={send} className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="flex min-w-0 flex-col gap-1 sm:flex-1">
          <label htmlFor={inputId} className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Alıcı adres
          </label>
          <input
            id={inputId}
            type="email"
            value={recipient}
            onChange={(event) => setRecipient(event.target.value)}
            placeholder="ad.soyad@firma.com"
            autoComplete="email"
            disabled={disabled}
            className="h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/30 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-400 dark:focus:ring-sky-400/30"
          />
        </div>
        <button
          type="submit"
          disabled={disabled || pending || !recipient.trim()}
          className="h-11 w-full shrink-0 rounded-lg border border-sky-600 bg-white px-4 text-sm font-semibold text-sky-700 hover:bg-sky-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-sky-400 dark:bg-slate-900 dark:text-sky-300 dark:hover:bg-slate-800 sm:w-fit"
        >
          {pending ? "Gönderiliyor..." : "Test e-postası gönder"}
        </button>
      </form>
      {view ? (
        <div role="status" className={`rounded-lg border px-3 py-2 text-xs leading-relaxed sm:text-sm ${tone}`}>
          <p className="font-medium">{view.ok ? MAIL_TEST_TEXT.ok(sentTo) : MAIL_TEST_TEXT.failed}</p>
          {!view.ok && view.detail ? <p className="mt-1 break-words font-mono text-[11px] opacity-80">{view.detail}</p> : null}
        </div>
      ) : null}
      {failedRequest ? (
        <p role="status" className={`rounded-lg border px-3 py-2 text-xs leading-relaxed sm:text-sm ${tone}`}>
          {MAIL_TEST_TEXT.unreachable}
        </p>
      ) : null}
    </div>
  );
}
