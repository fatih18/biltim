"use client";

import { toast } from "sonner";
import { useGenericApiActions } from "@/app/_hooks/UseNucleusApi";
import { copyText } from "@/app/_utils/copyText";
import { serverMessageOf } from "@/app/_utils/planReview";
import { useIntegrationsStore } from "../../_store/integrationsStore";
import { HINT } from "../../_utils/kurumsalStyle";
import { PRIMARY, SECONDARY } from "../../_utils/ssoHandoffText";

type Props = {
  /** The name the SSO team reads off its console (Redirect URL, ACS URL). */
  step: string;
  title: string;
  value: string;
  stored: string;
  fieldKey: "redirectUri" | "samlAcsUrl";
  scope: string;
  savable: boolean;
};

/* One address built for the SSO team: shown, copyable, and savable to this environment. */
export function AddressRow({ step, title, value, stored, fieldKey, scope, savable }: Props) {
  const actions = useGenericApiActions();
  const store = useIntegrationsStore();
  const saving = actions.KURUMSAL_CHOICE?.state?.isPending === true;
  const canSave = savable && stored !== value;

  const copy = () => {
    copyText(value).then((copied) => {
      if (copied) toast.success(`${title} kopyalandı.`);
      else toast.error("Kopyalanamadı; adresi seçip elle kopyalayın.");
    });
  };

  const save = () => {
    if (!canSave || saving) return;
    actions.KURUMSAL_CHOICE?.start({
      payload: { scope, key: fieldKey, value, kind: "text" },
      onAfterHandle: () => {
        toast.success(`${title} kaydedildi.`);
        store.requestReload();
      },
      onErrorHandle: (error) => toast.error(serverMessageOf(error) ?? `${title} kaydedilemedi. Sayfayı yenileyip tekrar deneyin.`),
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
        {step}. {title}
      </p>
      <p className="min-w-0 break-all rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-mono text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 sm:text-sm">
        {value || "—"}
      </p>
      <p className={`min-w-0 break-all ${HINT}`}>
        {!stored ? "Henüz kaydedilmedi." : stored === value ? `Kayıtlı ${title} bununla aynı.` : `Kayıtlı değer farklı: ${stored}`}
      </p>
      <div className="flex flex-col gap-2 xs:flex-row">
        <button type="button" onClick={copy} disabled={!value} className={SECONDARY}>
          Kopyala
        </button>
        {canSave ? (
          <button type="button" onClick={save} disabled={saving} className={PRIMARY}>
            {saving ? "Kaydediliyor..." : "Bu adresi kaydet"}
          </button>
        ) : null}
      </div>
    </div>
  );
}
