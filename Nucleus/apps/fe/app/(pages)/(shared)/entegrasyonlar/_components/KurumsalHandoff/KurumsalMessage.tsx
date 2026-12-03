"use client";

import { toast } from "sonner";
import { copyText } from "@/app/_utils/copyText";
import { type KurumsalPlan } from "../../_utils/kurumsalHandoff";
import { kurumsalMessage } from "../../_utils/kurumsalMessage";
import type { KurumsalProfileView } from "../../_utils/kurumsalSettings";
import { HINT } from "../../_utils/kurumsalStyle";
import { roleLabel } from "../../_utils/kurumsalUserText";
import { mailtoHref } from "../../_utils/ssoHandoff";
import { PRIMARY, SECONDARY } from "../../_utils/ssoHandoffText";

/*
 * The ready message for the SSO team, built from this environment's method,
 * user type and mapping. "E-posta taslağı aç" only opens the reader's own mail
 * program with the text filled in; the site sends nothing.
 */
export function KurumsalMessage({ plan, profile }: { plan: KurumsalPlan; profile: KurumsalProfileView }) {
  if (plan.verdict === "invalid") return null;
  const role = profile.effective.defaultRole ? roleLabel(profile.effective.defaultRole) : "";
  const message = kurumsalMessage(plan, profile, role);
  const saml = profile.method === "saml";

  const copy = () => {
    copyText(`${message.subject}\n\n${message.body}`).then((copied) => {
      if (copied) toast.success("Mesaj kopyalandı.");
      else toast.error("Kopyalanamadı; metni seçip elle kopyalayın.");
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">3. SSO ekibine gönderilecek mesaj</p>
      <p className={HINT}>
        Seçtiğiniz ortam, yöntem, kullanıcı tipi ve eşleşme bu metne işlenir; değiştirirseniz metin de değişir.{" "}
        {saml ? "SP metadata dosyasını mesaja ekleyin. Geri gelen IdP metadata'sını aşağıdaki Bağlantı bilgileri bölümüne girin." : "Gelen değerleri aşağıdaki alanlara girin, sonra bağlantıyı deneyin."}
      </p>
      <textarea
        readOnly
        value={`Konu: ${message.subject}\n\n${message.body}`}
        rows={12}
        aria-label="SSO ekibine gönderilecek mesaj"
        className="max-h-72 w-full min-w-0 resize-y rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] leading-relaxed text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 sm:text-xs"
      />
      <div className="flex flex-col gap-2 xs:flex-row">
        <button type="button" onClick={copy} className={PRIMARY}>
          Mesajı kopyala
        </button>
        <a href={mailtoHref(message)} className={SECONDARY}>
          E-posta taslağı aç
        </a>
      </div>
    </div>
  );
}
