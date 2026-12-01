"use client";

import { toast } from "sonner";
import { confirmDialog } from "@/app/_components/Global/ConfirmDialog";
import { useGenericApiActions } from "@/app/_hooks/UseNucleusApi";
import { MAIL_PROVIDER_LABEL, type MailProvider } from "@/app/_utils/mailStatus";
import { serverMessageOf } from "@/app/_utils/planReview";
import { useIntegrationsStore } from "../../_store/integrationsStore";
import { MAIL_CHOICE_SCOPE, type MailProviderDef } from "../../_utils/mailProviders";
import { switchConfirmText } from "../../_utils/mailText";

type MailSwitchProps = {
  def: MailProviderDef;
  /** The provider that is switched on now, as the server says. */
  activeProvider: MailProvider | null;
  /** Labels of the required fields still empty; sending is not switched on while any is left. */
  missing: readonly string[];
};

/*
 * Turns sending on through this provider, or off. On writes two settings, in
 * order: `email.provider` names it, then `email.<provider>.enabled` switches it
 * on (nucleus reads both live). Off writes only the switch, which stops all
 * mail. Switching away from another provider that is sending asks first.
 */
export function MailSwitch({ def, activeProvider, missing }: MailSwitchProps) {
  const actions = useGenericApiActions();
  const store = useIntegrationsStore();
  const busy = actions.MAIL_SWITCH?.state?.isPending === true;
  const isLive = activeProvider === def.key;

  const write = (scope: string, key: string, value: string, kind: string, then: () => void) => {
    actions.MAIL_SWITCH?.start({
      payload: { scope, key, value, kind },
      onAfterHandle: then,
      onErrorHandle: (error) => {
        toast.error(serverMessageOf(error) ?? "Ayar kaydedilemedi. Sayfayı yenileyip tekrar deneyin.");
        store.requestReload();
      },
    });
  };

  const turnOn = async () => {
    if (activeProvider && activeProvider !== def.key) {
      const text = switchConfirmText(MAIL_PROVIDER_LABEL[activeProvider], MAIL_PROVIDER_LABEL[def.key]);
      const confirmed = await confirmDialog({ ...text, confirmLabel: "Evet, geç", cancelLabel: "Vazgeç" });
      if (!confirmed) return;
    }
    write(MAIL_CHOICE_SCOPE, "provider", def.key, "text", () =>
      write(def.scope, "enabled", "true", "boolean", () => {
        toast.success(`E-posta gönderimi ${MAIL_PROVIDER_LABEL[def.key]} ile açıldı.`);
        store.requestReload();
      }),
    );
  };

  const turnOff = async () => {
    const confirmed = await confirmDialog({
      title: "E-posta gönderimi kapatılsın mı?",
      message: "Kapatılırsa plan ve denetim postaları gönderilmez; bilgiler silinmez, gönderim yeniden açılabilir.",
      confirmLabel: "Kapat",
      cancelLabel: "Vazgeç",
      tone: "danger",
    });
    if (!confirmed) return;
    write(def.scope, "enabled", "false", "boolean", () => {
      toast.success("E-posta gönderimi kapatıldı.");
      store.requestReload();
    });
  };

  if (isLive) {
    return (
      <button
        type="button"
        onClick={turnOff}
        disabled={busy}
        className="h-11 w-full rounded-lg border border-rose-300 bg-white px-4 text-sm font-semibold text-rose-700 hover:bg-rose-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-500 disabled:opacity-50 dark:border-rose-900/70 dark:bg-slate-900 dark:text-rose-300 dark:hover:bg-rose-950/40 xs:w-fit"
      >
        {busy ? "Kapatılıyor..." : "Gönderimi kapat"}
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {missing.length > 0 ? (
        <p role="status" className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200">
          Gönderim açılmadan önce şunlar girilmeli: {missing.join(", ")}. Eksik bilgiyle açılsaydı postalar sessizce gönderilmemiş olurdu.
        </p>
      ) : null}
      <button
        type="button"
        onClick={turnOn}
        disabled={busy || missing.length > 0}
        className="h-11 w-full rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400 xs:w-fit"
      >
        {busy ? "Açılıyor..." : `Gönderimi ${MAIL_PROVIDER_LABEL[def.key]} ile aç`}
      </button>
    </div>
  );
}
