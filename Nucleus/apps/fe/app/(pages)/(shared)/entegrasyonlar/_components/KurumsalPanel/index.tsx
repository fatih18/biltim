"use client";

import { useGenericApiActions } from "@/app/_hooks/UseNucleusApi";
import { useIntegrationsStore } from "../../_store/integrationsStore";
import { profileOf, readKurumsalView } from "../../_utils/kurumsalSettings";
import { CARD } from "../../_utils/kurumsalStyle";
import { kurumsalReadiness } from "../../_utils/kurumsalText";
import { whoSignsIn } from "../../_utils/kurumsalUserText";
import { KurumsalFields } from "../KurumsalFields";
import { KurumsalHandoff } from "../KurumsalHandoff";
import { KurumsalMethod } from "../KurumsalMethod";
import { KurumsalProfiles } from "../KurumsalProfiles";
import { KurumsalSwitch } from "../KurumsalSwitch";
import { KurumsalTest } from "../KurumsalTest";
import { KurumsalUsers } from "../KurumsalUsers";
import { SlotsProblem } from "../SlotsProblem";
import { KurumsalSkeleton } from "./KurumsalSkeleton";

/*
 * Corporate SSO (OIDC / SAML 2.0) settings, read from the KURUMSAL_SETTINGS
 * action's state that SettingsLoader keeps current (a save, a delete or a
 * switch reads it again). Nothing is copied out of that state. Everything below
 * the environment tabs is keyed by the tab, so a half-typed value never moves
 * to another environment.
 */
export function KurumsalPanel() {
  const actions = useGenericApiActions();
  const store = useIntegrationsStore();
  const state = actions.KURUMSAL_SETTINGS?.state;
  const view = readKurumsalView(state?.data);
  const failed = state?.isPending !== true && state?.error != null;

  if (failed && !view) return <SlotsProblem code={state?.code ?? 0} />;
  if (!view) return <KurumsalSkeleton />;

  const readiness = kurumsalReadiness(view);
  const active = profileOf(view, null);
  const edited = profileOf(view, store.kurumsalProfile);
  const blocked = !active.ready || !view.storeAvailable;

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      <section
        aria-label="Kurumsal giriş durumu"
        className={`rounded-xl border p-4 sm:p-5 ${readiness.ready ? "border-emerald-300 bg-emerald-50 dark:border-emerald-900/70 dark:bg-emerald-950/30" : "border-amber-300 bg-amber-50 dark:border-amber-900/70 dark:bg-amber-950/30"}`}
      >
        <h3 className={`text-sm font-semibold sm:text-base ${readiness.ready ? "text-emerald-900 dark:text-emerald-200" : "text-amber-900 dark:text-amber-200"}`}>
          {readiness.headline}
        </h3>
        <p className={`mt-1 text-xs leading-relaxed sm:text-sm ${readiness.ready ? "text-emerald-800 dark:text-emerald-300" : "text-amber-800 dark:text-amber-300"}`}>
          {readiness.detail}
        </p>
      </section>

      <KurumsalProfiles />
      <div key={`${edited.id}-${edited.method}`} className="flex flex-col gap-4 sm:gap-6">
        <KurumsalMethod />
        <KurumsalHandoff />
        <KurumsalFields />
        <KurumsalUsers />
        <KurumsalTest />
      </div>

      <section aria-label="Kurumsal girişi aç ya da kapat" className={CARD}>
        <KurumsalSwitch
          settingKey="enabled"
          scope={view.globalScope}
          checked={view.enabled}
          onText={`Açık: giriş sayfasında kurumsal giriş düğmesi görünür. ${whoSignsIn(active.effective.userType)}`}
          disabled={blocked && !view.enabled}
          reason="Anahtar, kullanımdaki ortamın değerlerinin hepsi girilince açılabilir. Eksikler sayfanın üstündeki kutuda yazıyor."
        />
      </section>
    </div>
  );
}
