"use client";

import { toast } from "sonner";
import { copyText } from "@/app/_utils/copyText";
import { type HandoffPlan, handoffMessage, mailtoHref } from "../../_utils/ssoHandoff";
import { PRIMARY, SECONDARY } from "../../_utils/ssoHandoffText";

/*
 * Step 3: the ready message for the identity team. "E-posta taslağı aç" only
 * opens the reader's own mail program with the text filled in; the site sends
 * nothing.
 */
export function MessageStep({ plan, screenUrl }: { plan: HandoffPlan; screenUrl: string }) {
  if (plan.verdict === "invalid") return null;
  const message = handoffMessage(plan, screenUrl);

  const copy = async () => {
    const copied = await copyText(`${message.subject}\n\n${message.body}`);
    if (copied) toast.success("Mesaj kopyalandı.");
    else toast.error("Kopyalanamadı; metni seçip elle kopyalayın.");
  };

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">3. Kimlik ekibine gönderilecek mesaj</p>
      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
        Kayıt için gereken bütün ayarlar ve geri istenen üç değer bu metinde. Gelen değerleri aşağıdaki alanlara girin, sonra Bağlantıyı dene.
      </p>
      <pre tabIndex={0} aria-label="Kimlik ekibine gönderilecek mesaj" className="max-h-72 overflow-auto focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-500 whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 sm:text-xs">
        <span className="font-semibold">Konu: {message.subject}</span>
        {"\n\n"}
        {message.body}
      </pre>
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
