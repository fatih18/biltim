"use client";

import { useGenericApiActions } from "@/app/_hooks/UseNucleusApi";
import { readTestResult } from "../../_utils/testResult";
import { TEST_TEXT } from "../../_utils/ssoText";

/*
 * "Bağlantıyı dene": the server asks Microsoft whether the values are accepted,
 * without anyone signing in. It cannot check the redirect URI (Microsoft only
 * looks at that during a real sign-in); the field warning covers what can be
 * checked of it here. The result is read from the action's own state.
 */
export function SsoConnectionTest({ disabled }: { disabled: boolean }) {
  const actions = useGenericApiActions();
  const action = actions.SECRET_TEST;
  const pending = action?.state?.isPending === true;
  const view = pending ? null : readTestResult(action?.state?.data);
  const failedRequest = !pending && !view && action?.state?.error != null;

  const run = () => {
    action?.start({ payload: { target: "oauth", provider: "microsoft" } });
  };

  const tone = view?.ok
    ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-900/70 dark:bg-emerald-950/40 dark:text-emerald-200"
    : "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200";

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={run}
        disabled={disabled || pending}
        className="h-11 w-full rounded-lg border border-sky-600 bg-white px-4 text-sm font-semibold text-sky-700 hover:bg-sky-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-sky-400 dark:bg-slate-900 dark:text-sky-300 dark:hover:bg-slate-800 xs:w-fit"
      >
        {pending ? "Microsoft'a soruluyor..." : "Bağlantıyı dene"}
      </button>
      {view ? (
        <div role="status" className={`rounded-lg border px-3 py-2 text-xs leading-relaxed sm:text-sm ${tone}`}>
          <p className="font-medium">{view.ok ? TEST_TEXT.ok : TEST_TEXT.failed}</p>
          {view.detail ? <p className="mt-1 break-words font-mono text-[11px] opacity-80">{view.detail}</p> : null}
        </div>
      ) : null}
      {failedRequest ? (
        <p role="status" className={`rounded-lg border px-3 py-2 text-xs leading-relaxed sm:text-sm ${tone}`}>
          {TEST_TEXT.unreachable}
        </p>
      ) : null}
    </div>
  );
}
