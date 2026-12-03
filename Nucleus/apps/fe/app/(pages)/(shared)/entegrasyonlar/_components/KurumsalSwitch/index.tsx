"use client";

import { useId } from "react";
import { toast } from "sonner";
import { useGenericApiActions } from "@/app/_hooks/UseNucleusApi";
import { serverMessageOf } from "@/app/_utils/planReview";
import { useIntegrationsStore } from "../../_store/integrationsStore";
import { KURUMSAL_SWITCH_TEXT } from "../../_utils/kurumsalText";

type KurumsalSwitchProps = {
  settingKey: "enabled" | "requireVerifiedEmail";
  /** The secret-store scope the setting lives in: the global one, or an environment's. */
  scope: string;
  checked: boolean;
  /** The sentence under the switch when it is on; defaults to the generic one. */
  onText?: string;
  disabled?: boolean;
  /** Why the switch cannot be pressed, shown under it. */
  reason?: string;
};

/*
 * A labelled on/off switch for one corporate sign-in setting. Pressing writes
 * 'true' or 'false' through `PUT /secrets/:scope/:key`; nucleus reads it live,
 * so nothing restarts. The state shown always comes from the server's answer
 * (the store reload), never from a local copy.
 */
export function KurumsalSwitch({ settingKey, scope, checked, onText, disabled = false, reason }: KurumsalSwitchProps) {
  const actions = useGenericApiActions();
  const store = useIntegrationsStore();
  const labelId = useId();
  const text = KURUMSAL_SWITCH_TEXT[settingKey];
  const busy = actions.KURUMSAL_SWITCH?.state?.isPending === true;

  const press = () => {
    if (busy || disabled) return;
    const next = !checked;
    actions.KURUMSAL_SWITCH?.start({
      payload: { scope, key: settingKey, value: next ? "true" : "false", kind: "text" },
      onAfterHandle: () => {
        toast.success(`${text.label}: ${next ? "açıldı" : "kapatıldı"}.`);
        store.requestReload();
      },
      onErrorHandle: (error) => {
        toast.error(serverMessageOf(error) ?? `${text.label} değiştirilemedi. Sayfayı yenileyip tekrar deneyin.`);
        store.requestReload();
      },
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <span id={labelId} className="min-w-0 text-sm font-semibold text-slate-900 dark:text-slate-100">
          {text.label}
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          aria-labelledby={labelId}
          onClick={press}
          disabled={busy || disabled}
          className={`relative inline-flex h-11 w-16 shrink-0 items-center rounded-full border px-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 disabled:cursor-not-allowed disabled:opacity-50 ${checked ? "border-emerald-600 bg-emerald-600 dark:border-emerald-500 dark:bg-emerald-500" : "border-slate-300 bg-slate-200 dark:border-slate-700 dark:bg-slate-800"}`}
        >
          <span
            aria-hidden="true"
            className={`h-8 w-8 rounded-full bg-white shadow transition-transform dark:bg-slate-950 ${checked ? "translate-x-5" : "translate-x-0"}`}
          />
        </button>
      </div>
      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">{checked ? (onText ?? text.on) : text.off}</p>
      {disabled && reason ? (
        <p role="status" className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200">
          {reason}
        </p>
      ) : null}
    </div>
  );
}
