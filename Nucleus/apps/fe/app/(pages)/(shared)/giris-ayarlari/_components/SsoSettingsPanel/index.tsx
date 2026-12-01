"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { useGenericApiActions } from "@/app/_hooks/UseNucleusApi";
import { useSsoSettingsStore } from "../../_store/ssoSettingsStore";
import { missingSsoKeys, readSsoSlots, suggestedRedirectUri } from "../../_utils/ssoSlots";
import { readinessText } from "../../_utils/ssoText";
import { SsoConnectionTest } from "../SsoConnectionTest";
import { SsoFieldRow } from "../SsoFieldRow";
import { SsoSettingsSkeleton } from "./SsoSettingsSkeleton";

/*
 * Microsoft sign-in settings (GET /secrets/slots). The slots stay in the
 * action's state; a save or a delete bumps the store's `reloads` and this reads
 * them again. 503 means the server's encrypted store is off (no master key);
 * 403 means the caller is not the godmin. Both are said in words.
 */
export function SsoSettingsPanel() {
  const actions = useGenericApiActions();
  const action = actions.SECRETS_SLOTS;
  const { reloads } = useSsoSettingsStore();
  const [origin, setOrigin] = useState("");

  const load = useEffectEvent(() => {
    setOrigin(window.location.origin);
    action?.start({ payload: {} });
  });

  useEffect(() => {
    load();
  }, [reloads]);

  const state = action?.state;
  const slots = readSsoSlots(state?.data);
  const failed = state?.isPending !== true && state?.error != null;

  if (failed && !slots) return <PanelProblem code={state?.code ?? 0} onRetry={load} />;
  if (!slots) return <SsoSettingsSkeleton />;

  const missing = missingSsoKeys(slots);
  const readiness = readinessText(missing);
  const suggestion = origin ? suggestedRedirectUri(origin) : "";
  const credentialsSet = !missing.some((key) => key !== "redirectUri");

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      <section
        aria-label="Microsoft ile giriş durumu"
        className={`rounded-xl border p-4 sm:p-5 ${readiness.ready ? "border-emerald-300 bg-emerald-50 dark:border-emerald-900/70 dark:bg-emerald-950/30" : "border-amber-300 bg-amber-50 dark:border-amber-900/70 dark:bg-amber-950/30"}`}
      >
        <h2 className={`text-sm font-semibold sm:text-base ${readiness.ready ? "text-emerald-900 dark:text-emerald-200" : "text-amber-900 dark:text-amber-200"}`}>
          {readiness.headline}
        </h2>
        <p className={`mt-1 text-xs leading-relaxed sm:text-sm ${readiness.ready ? "text-emerald-800 dark:text-emerald-300" : "text-amber-800 dark:text-amber-300"}`}>
          {readiness.detail}
        </p>
      </section>

      <section aria-label="Microsoft Entra ID bilgileri" className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <ul className="flex flex-col">
          {slots.map((slot) => (
            <SsoFieldRow key={slot.key} slot={slot} suggestion={suggestion} />
          ))}
        </ul>
      </section>

      <section aria-label="Bağlantı testi" className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Bağlantı testi</h2>
        <p className="mb-3 mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          Kimse giriş yapmadan sunucu Microsoft'a bilgilerin doğru olup olmadığını sorar. Redirect URI ancak gerçek bir girişte denetlenir.
        </p>
        <SsoConnectionTest disabled={!credentialsSet} />
      </section>
    </div>
  );
}

function PanelProblem({ code, onRetry }: { code: number; onRetry: () => void }) {
  const message =
    code === 503
      ? "Sunucunun şifreli kimlik bilgisi deposu kapalı: ana anahtar bulunamadı. Arka ucun .env dosyasında SESSION_TOKEN_SECRET (ya da NUCLEUS_SECRETS_KEY) tanımlı olmalı; tanımlandıktan sonra arka uç yeniden başlatılır."
      : code === 403
        ? "Bu ayarları yalnız godmin hesabı görebilir ve değiştirebilir."
        : "Ayarlar okunamadı. Bağlantınızı kontrol edip tekrar deneyin.";
  return (
    <section role="alert" className="flex flex-col gap-3 rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200 sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <p className="min-w-0 break-words leading-relaxed">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="h-10 shrink-0 rounded-lg border border-rose-300 bg-white px-4 text-sm font-semibold text-rose-800 hover:bg-rose-100 dark:border-rose-800 dark:bg-slate-900 dark:text-rose-200 dark:hover:bg-slate-800"
      >
        Tekrar dene
      </button>
    </section>
  );
}
