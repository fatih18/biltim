import { MAIL_PROVIDER_LABEL, type MailStatusView } from "@/app/_utils/mailStatus";

/*
 * The words of the mail part of the Entegrasyonlar screen. Each state says what
 * is the case, what it means for the plan and audit mails, and what to do here
 * (or, for a missing package, who does it on the server).
 */

export type MailStateTone = "on" | "off" | "problem";

export type MailStateText = { tone: MailStateTone; headline: string; detail: string };

function activeLabel(view: MailStatusView): string {
  return view.activeProvider ? MAIL_PROVIDER_LABEL[view.activeProvider] : "Seçilen sağlayıcı";
}

export function mailStateText(view: MailStatusView): MailStateText {
  if (view.available) {
    const label = view.provider ? MAIL_PROVIDER_LABEL[view.provider] : activeLabel(view);
    return {
      tone: "on",
      headline: `E-posta gönderimi açık: ${label}${view.senderAddress ? `, gönderen ${view.senderAddress}` : ""}`,
      detail:
        "Plan ve denetim postaları bu hesaptan gider. Bir değişiklik yeniden başlatma gerekmeden bir sonraki gönderimde geçerli olur.",
    };
  }
  if (!view.providerConfigured) {
    return {
      tone: "off",
      headline: "E-posta gönderimi kapalı",
      detail:
        "Plan ve denetim postaları gönderilmiyor. Aşağıdan bir sağlayıcı seçin, bilgilerini girin ve gönderimi açın.",
    };
  }
  if (!view.packageInstalled) {
    return {
      tone: "problem",
      headline: `${activeLabel(view)} seçili ama '${view.packageName || "sağlayıcının"}' paketi sunucuda kurulu değil`,
      detail:
        "Paket kurulana kadar e-posta gönderilmez. Sunucuda Nucleus klasöründe bun install --frozen-lockfile çalıştırılıp servis yeniden başlatılmalı (npm erişimi gerekir); bu adımı sistem yöneticisi yapar.",
    };
  }
  return {
    tone: "problem",
    headline: `${activeLabel(view)} seçili ama bu bilgilerle başlatılamadı`,
    detail:
      "Eksik ya da hatalı bir alan var, e-posta gönderilmiyor. Aşağıdaki bilgileri kontrol edip düzeltin, sonra test e-postası gönderin.",
  };
}

export const MAIL_STATE_UNREADABLE: MailStateText = {
  tone: "problem",
  headline: "E-posta durumu okunamadı",
  detail: "Gönderimin açık mı kapalı mı olduğu görünmüyor; postaların gönderimi bundan etkilenmez. Sayfayı yenileyip tekrar deneyin.",
};

export const MAIL_TEST_TEXT = {
  ok: (recipient: string) =>
    `Test e-postası ${recipient} adresine gönderildi. Gelen kutusunu ve gereksiz klasörünü kontrol edin.`,
  failed:
    "Test e-postası gönderilemedi. Sunucu, posta kutusu ve şifreyi kontrol edin; sağlayıcının cevabı aşağıda.",
  unreachable: "Sunucuya ulaşılamadı ya da cevap okunamadı. Bağlantınızı kontrol edip tekrar deneyin.",
};

/** What turning a provider on means, said before it happens when another one is sending. */
export function switchConfirmText(from: string, to: string): { title: string; message: string } {
  return {
    title: `Gönderim ${to} ile yapılsın mı?`,
    message: `Plan ve denetim postaları şu an ${from} ile gidiyor. Onaylarsanız bundan sonraki postalar ${to} ile gönderilir.`,
  };
}
