"use client";

import { toast } from "sonner";
import { confirmDialog } from "@/app/_components/Global/ConfirmDialog";
import { useGenericApiActions } from "@/app/_hooks/UseNucleusApi";
import { serverMessageOf } from "@/app/_utils/planReview";
import { useIntegrationsStore } from "../../_store/integrationsStore";
import { ENV_LABEL, profileOf, readKurumsalView } from "../../_utils/kurumsalSettings";
import { CARD, CARD_TITLE, HINT } from "../../_utils/kurumsalStyle";
import { activateText } from "../../_utils/kurumsalText";
import { PRIMARY } from "../../_utils/ssoHandoffText";

const BADGE = "inline-flex w-fit items-center rounded-full border px-2 py-0.5 text-[11px] font-medium";

/*
 * "Ortam": three tabs (Test, Preprod, Canlı), each with its own values. The tab
 * being edited is shared UI state in the store; the environment in use is the
 * server's activeProfile, changed only by "Bu ortamı kullanıma al" (with a
 * confirmation while sign-in is on, because sign-ins move at once).
 */
export function KurumsalProfiles() {
  const actions = useGenericApiActions();
  const store = useIntegrationsStore();
  const view = readKurumsalView(actions.KURUMSAL_SETTINGS?.state?.data);
  if (!view) return null;
  const selected = profileOf(view, store.kurumsalProfile);
  const inUse = selected.id === view.activeProfile;
  const busy = actions.KURUMSAL_CHOICE?.state?.isPending === true;

  const activate = async () => {
    if (busy || inUse) return;
    if (view.enabled) {
      const text = activateText(selected, true);
      const confirmed = await confirmDialog({ title: text.title, message: text.message, confirmLabel: "Kullanıma al", cancelLabel: "Vazgeç", tone: "danger" });
      if (!confirmed) return;
    }
    actions.KURUMSAL_CHOICE?.start({
      payload: { scope: view.globalScope, key: "activeProfile", value: selected.id, kind: "text" },
      onAfterHandle: () => {
        toast.success(`${ENV_LABEL[selected.id]} ortamı kullanıma alındı.`);
        store.requestReload();
      },
      onErrorHandle: (error) => toast.error(serverMessageOf(error) ?? "Ortam değiştirilemedi. Sayfayı yenileyip tekrar deneyin."),
    });
  };

  return (
    <section aria-label="Ortam" className={`${CARD} flex flex-col gap-3`}>
      <h3 className={CARD_TITLE}>Ortam</h3>
      <p className={HINT}>Her ortamın değerleri ayrıdır: bir sekmede yaptığınız değişiklik ötekilere geçmez. Girişte yalnız "Kullanımda" yazan ortam geçerlidir.</p>
      <div role="group" aria-label="Ortam seç" className="grid grid-cols-3 gap-2">
        {view.profiles.map((profile) => {
          const active = profile.id === selected.id;
          return (
            <button
              key={profile.id}
              type="button"
              aria-pressed={active}
              onClick={() => store.setKurumsalProfile(profile.id)}
              className={`flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${active ? "border-sky-600 bg-sky-50 text-sky-900 dark:border-sky-400 dark:bg-sky-950/40 dark:text-sky-200" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"}`}
            >
              {ENV_LABEL[profile.id]}
              {profile.id === view.activeProfile ? (
                <span className={`${BADGE} border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900/70 dark:bg-emerald-950/40 dark:text-emerald-300`}>Kullanımda</span>
              ) : (
                <span className={`${BADGE} ${profile.ready ? "border-slate-300 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300" : "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-300"}`}>
                  {profile.ready ? "Hazır" : "Eksik"}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {inUse ? (
        <p className={HINT}>{ENV_LABEL[selected.id]} ortamı seçili: giriş açıldığında bu ortamın değerleri kullanılır.</p>
      ) : (
        <div className="flex flex-col gap-2 xs:flex-row xs:items-center">
          <button type="button" onClick={activate} disabled={busy} className={PRIMARY}>
            Bu ortamı kullanıma al
          </button>
          <p className={HINT}>Girişte şu an {ENV_LABEL[view.activeProfile]} ortamı kullanılıyor.</p>
        </div>
      )}
    </section>
  );
}
