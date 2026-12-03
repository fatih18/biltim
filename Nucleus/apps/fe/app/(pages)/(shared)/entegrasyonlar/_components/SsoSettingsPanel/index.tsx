"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { useGenericApiActions } from "@/app/_hooks/UseNucleusApi";
import { missingSsoKeys, readSsoSlots, suggestedRedirectUri } from "../../_utils/ssoSlots";
import { readinessText } from "../../_utils/ssoText";
import { SsoConnectionTest } from "../SsoConnectionTest";
import { SlotsProblem } from "../SlotsProblem";
import { SsoFieldRow } from "../SsoFieldRow";
import { SsoSettingsSkeleton } from "./SsoSettingsSkeleton";

/*
 * Microsoft sign-in settings, read from the slots SettingsLoader keeps in the
 * SECRETS_SLOTS action's state (a save or a delete reads them again).
 */
export function SsoSettingsPanel() {
  const actions = useGenericApiActions();
  const action = actions.SECRETS_SLOTS;
  const [origin, setOrigin] = useState("");

  const readOrigin = useEffectEvent(() => setOrigin(window.location.origin));

  useEffect(() => {
    readOrigin();
  }, []);

  const state = action?.state;
  const slots = readSsoSlots(state?.data);
  const failed = state?.isPending !== true && state?.error != null;

  if (failed && !slots) return <SlotsProblem code={state?.code ?? 0} />;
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
        <h3 className={`text-sm font-semibold sm:text-base ${readiness.ready ? "text-emerald-900 dark:text-emerald-200" : "text-amber-900 dark:text-amber-200"}`}>
          {readiness.headline}
        </h3>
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

      <section aria-label="Microsoft bağlantı testi" className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Bağlantı testi</h3>
        <p className="mb-3 mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          Kimse giriş yapmadan sunucu Microsoft'a bilgilerin doğru olup olmadığını sorar. Redirect URI ancak gerçek bir girişte denetlenir.
        </p>
        <SsoConnectionTest disabled={!credentialsSet} />
      </section>
    </div>
  );
}
