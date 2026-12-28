import { MAIL_PROVIDER_LABEL, type MailStatusView } from "@/app/_utils/mailStatus";

/*
 * The sentences of the mail status line on the master data screen (R63, R70).
 *
 * Each says what is the case, what it means for the plan mails and, where
 * someone has to act, what to do and who does it. Merkez Ekip reads them; the
 * mail account is entered by the godmin on the Entegrasyonlar screen, so the
 * way out names the godmin. Only a missing package is a server job (the
 * system administrator's).
 */

/** `on`: mail goes out. `off`: no mail goes out (no provider, or its package is missing). `attention`: mail goes out but some mails did not or will not. */
export type MailStatusTone = "on" | "off" | "attention";

export type MailStatusText = {
  tone: MailStatusTone;
  headline: string;
  detail: string | null;
};

/** The answer could not be read at all: the line says so instead of guessing "off" or "on". */
export const MAIL_STATUS_UNREADABLE: MailStatusText = {
  tone: "attention",
  headline: "E-posta durumu okunamadı.",
  detail:
    "Bildirimlerin açık mı kapalı mı olduğu bu ekranda görünmüyor; plan ve denetim postalarının gönderimi bundan etkilenmez. Tekrar deneyin, sürerse sistem yöneticisine bildirin.",
};

/** Where the account is entered. */
const SETTINGS_WAY = "Merkez Ekip ya da godmin Entegrasyonlar ekranında (menü > Entegrasyonlar)";

/** What waits and what was missed while mail is off: the same two sentences whatever the reason it is off. */
function offBacklogParts(view: MailStatusView): string[] {
  const parts: string[] = [];
  if (view.pending > 0) {
    parts.push(
      `Şu an ${view.pending} planın postası bekliyor; ${view.windowHours} saat dolmadan e-posta açılırsa gönderilir, dolarsa süresi geçer.`
    );
  }
  if (view.expired > 0) {
    parts.push(
      `Son ${view.expiredDays} günde ${view.expired} planın postası süresi dolduğu için hiç gönderilmedi ve artık gönderilmeyecek.`
    );
  }
  return parts;
}

const offLine = (headline: string, way: string, view: MailStatusView): MailStatusText => ({
  tone: "off",
  headline,
  detail: [way, ...offBacklogParts(view)].join(" "),
});

function providerName(view: MailStatusView): string {
  return view.activeProvider ? MAIL_PROVIDER_LABEL[view.activeProvider] : "Seçilen sağlayıcı";
}

/** No provider is switched on: nothing was set up yet, or the godmin turned sending off. */
function offText(view: MailStatusView): MailStatusText {
  return offLine(
    "E-posta bildirimleri kapalı: gönderen e-posta hesabı ayarlanmadı ya da gönderim kapatıldı. Açılana kadar plan ve denetim postaları gönderilmez.",
    `Gönderen hesabı ${SETTINGS_WAY} girer ve gönderimi açar.`,
    view
  );
}

/**
 * A provider is on but the package it loads is not installed on the server. Nothing is sent until it is
 * there; installing it is a server job, so this one names the system administrator.
 */
function packageMissingText(view: MailStatusView): MailStatusText {
  const pkg = view.packageName || "sağlayıcının";
  return offLine(
    `${providerName(view)} ile gönderim açık ama '${pkg}' paketi sunucuda kurulu değil. Paket kurulana kadar plan ve denetim postaları gönderilmez.`,
    "Sunucuda Nucleus klasöründe bun install --frozen-lockfile çalıştırıp servisi yeniden başlatın (npm erişimi gerekir). Bu adımı sistem yöneticisi yapar.",
    view
  );
}

/**
 * A provider is on and its package loads, yet it is not available: the client refused the account (a malformed
 * connection string, an empty server or mailbox). Saying "never entered" would send the reader looking for a missing
 * value; the values exist and need correcting.
 */
function valuesRejectedText(view: MailStatusView): MailStatusText {
  return offLine(
    `${providerName(view)} ile gönderim açık ama sağlayıcı girilen bilgilerle başlatılamadı (bir alan eksik ya da hatalı olabilir). Düzelene kadar plan ve denetim postaları gönderilmez.`,
    `Bilgileri ${SETTINGS_WAY} kontrol eder, düzeltir ve "Test e-postası gönder" ile dener.`,
    view
  );
}

function onText(view: MailStatusView): MailStatusText {
  const provider = view.provider ? MAIL_PROVIDER_LABEL[view.provider] : "sağlayıcı bilinmiyor";
  const sender = view.senderAddress || "adres bilinmiyor";
  const parts: string[] = [];
  if (view.failed > 0) {
    parts.push(
      `Hatalı: ${view.failed} planın postası ${view.maxAttempts} denemede de gönderilemedi ve tekrar denenmeyecek; sağlayıcı ayarlarını ve alıcı adreslerini kontrol edin.`
    );
  }
  if (view.expired > 0) {
    parts.push(
      `Süresi geçen: ${view.expired} planın postası ${view.windowHours} saat içinde gönderilemediği için artık gönderilmeyecek (son ${view.expiredDays} gün).`
    );
  }
  return {
    tone: parts.length > 0 ? "attention" : "on",
    headline: `E-posta bildirimleri açık: ${provider}, gönderen ${sender}. Bekleyen: ${view.pending}, hatalı: ${view.failed}, süresi geçen: ${view.expired}.`,
    detail: parts.length > 0 ? parts.join(" ") : null,
  };
}

export function buildMailStatusText(view: MailStatusView): MailStatusText {
  if (view.available) return onText(view);
  if (!view.providerConfigured) return offText(view);
  return view.packageInstalled ? valuesRejectedText(view) : packageMissingText(view);
}
