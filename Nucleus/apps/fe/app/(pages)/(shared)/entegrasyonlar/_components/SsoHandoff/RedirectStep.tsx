"use client";

import { toast } from "sonner";
import { copyText } from "@/app/_utils/copyText";
import { serverMessageOf } from "@/app/_utils/planReview";
import { useGenericApiActions } from "@/app/_hooks/UseNucleusApi";
import { useIntegrationsStore } from "../../_store/integrationsStore";
import type { HandoffPlan } from "../../_utils/ssoHandoff";
import { PRIMARY, SECONDARY, storedRedirectText } from "../../_utils/ssoHandoffText";
import { SSO_SCOPE } from "../../_utils/ssoSlots";

/* Step 2: the redirect URI built from the address, copied or saved in one press. */
export function RedirectStep({ plan, stored }: { plan: HandoffPlan; stored: string }) {
  const actions = useGenericApiActions();
  const store = useIntegrationsStore();
  const saving = actions.SECRET_SET?.state?.isPending === true;
  const canSave = plan.savable && stored !== plan.redirectUri;

  const copy = async () => {
    const copied = await copyText(plan.redirectUri);
    if (copied) toast.success("Redirect URI kopyalandı.");
    else toast.error("Kopyalanamadı; adresi seçip elle kopyalayın.");
  };

  const save = () => {
    if (!canSave || saving) return;
    actions.SECRET_SET?.start({
      payload: { scope: SSO_SCOPE, key: "redirectUri", value: plan.redirectUri, kind: "text" },
      onAfterHandle: () => {
        toast.success("Redirect URI kaydedildi.");
        store.requestReload();
      },
      onErrorHandle: (error) => {
        toast.error(serverMessageOf(error) ?? "Redirect URI kaydedilemedi. Sayfayı yenileyip tekrar deneyin.");
      },
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">2. Redirect URI</p>
      <p className="min-w-0 break-all rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-mono text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 sm:text-sm">
        {plan.redirectUri || "—"}
      </p>
      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">{storedRedirectText(stored, plan.redirectUri, plan.savable)}</p>
      <div className="flex flex-col gap-2 xs:flex-row">
        <button type="button" onClick={copy} disabled={!plan.redirectUri} className={SECONDARY}>
          Kopyala
        </button>
        {canSave ? (
          <button type="button" onClick={save} disabled={saving} className={PRIMARY}>
            {saving ? "Kaydediliyor..." : "Redirect URI olarak kaydet"}
          </button>
        ) : null}
      </div>
    </div>
  );
}
