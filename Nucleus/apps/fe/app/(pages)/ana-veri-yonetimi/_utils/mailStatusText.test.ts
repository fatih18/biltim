import { describe, expect, it } from "bun:test";
import { MAIL_STATUS_UNREADABLE, buildMailStatusText } from "./mailStatusText";
import type { MailStatusView } from "@/app/_utils/mailStatus";

const VIEW: MailStatusView = {
  available: true,
  providerConfigured: true,
  packageInstalled: true,
  packageName: "@azure/communication-email",
  provider: "azure",
  activeProvider: "azure",
  senderAddress: "denetim@firma.example",
  windowHours: 48,
  maxAttempts: 5,
  expiredDays: 30,
  pending: 3,
  failed: 0,
  expired: 0,
};

const off = (over: Partial<MailStatusView> = {}): MailStatusView => ({
  ...VIEW,
  available: false,
  providerConfigured: false,
  packageName: "",
  provider: null,
  activeProvider: null,
  senderAddress: "",
  pending: 0,
  ...over,
});

const WAY = "Gönderen hesabı Merkez Ekip ya da godmin Entegrasyonlar ekranında (menü > Entegrasyonlar) girer ve gönderimi açar.";

describe("when no provider is switched on", () => {
  it("says mail is off, what that means and who turns it on where", () => {
    const text = buildMailStatusText(off());
    expect(text.tone).toBe("off");
    expect(text.headline).toBe(
      "E-posta bildirimleri kapalı: gönderen e-posta hesabı ayarlanmadı ya da gönderim kapatıldı. Açılana kadar plan ve denetim postaları gönderilmez."
    );
    expect(text.detail).toBe(WAY);
  });

  it("no longer sends anyone to the server environment", () => {
    const text = buildMailStatusText(off({ pending: 2 }));
    expect(text.detail).not.toContain("AZURE_EMAIL");
    expect(text.detail).not.toContain("yeniden başlatın");
  });

  it("says how many plans still wait and until when they can be mailed", () => {
    const text = buildMailStatusText(off({ pending: 4 }));
    expect(text.detail).toContain("Şu an 4 planın postası bekliyor; 48 saat dolmadan e-posta açılırsa gönderilir, dolarsa süresi geçer.");
  });

  it("says how many plans were missed for good, within the look-back", () => {
    const text = buildMailStatusText(off({ expired: 7 }));
    expect(text.detail).toContain("Son 30 günde 7 planın postası süresi dolduğu için hiç gönderilmedi");
  });

  it("keeps the way out first, then the waiting plans, then the missed ones", () => {
    const detail = buildMailStatusText(off({ pending: 2, expired: 1 })).detail ?? "";
    expect(detail.indexOf(WAY)).toBe(0);
    expect(detail.indexOf("bekliyor")).toBeGreaterThan(detail.indexOf(WAY));
    expect(detail.indexOf("süresi dolduğu")).toBeGreaterThan(detail.indexOf("bekliyor"));
  });

  it("is the plain off line whether or not some package loads", () => {
    for (const view of [off({ packageInstalled: true }), off({ packageInstalled: false })]) {
      expect(buildMailStatusText(view).headline).toContain("hesabı ayarlanmadı");
    }
  });
});

describe("when a provider is on but its package is not installed", () => {
  const missing = (over: Partial<MailStatusView> = {}) =>
    off({ providerConfigured: true, packageInstalled: false, activeProvider: "smtp", packageName: "nodemailer", ...over });
  const HOW =
    "Sunucuda Nucleus klasöründe bun install --frozen-lockfile çalıştırıp servisi yeniden başlatın (npm erişimi gerekir). Bu adımı sistem yöneticisi yapar.";

  it("names the provider and the package, says no mail goes out, and that it is a server job", () => {
    const text = buildMailStatusText(missing());
    expect(text.tone).toBe("off");
    expect(text.headline).toBe(
      "SMTP ile gönderim açık ama 'nodemailer' paketi sunucuda kurulu değil. Paket kurulana kadar plan ve denetim postaları gönderilmez."
    );
    expect(text.detail?.indexOf(HOW)).toBe(0);
  });

  it("names the Azure package for Azure", () => {
    const text = buildMailStatusText(missing({ activeProvider: "azure", packageName: "@azure/communication-email" }));
    expect(text.headline).toContain("Azure ile gönderim açık ama '@azure/communication-email' paketi");
  });

  it("starts with the way out, then the waiting plans, then the missed ones", () => {
    const detail = buildMailStatusText(missing({ pending: 2, expired: 1 })).detail ?? "";
    expect(detail.indexOf("Şu an 2 planın postası bekliyor")).toBeGreaterThan(detail.indexOf(HOW));
    expect(detail.indexOf("Son 30 günde 1 planın postası")).toBeGreaterThan(detail.indexOf("bekliyor"));
  });

  it("never replaces the line of a provider that is running", () => {
    expect(buildMailStatusText({ ...VIEW, packageInstalled: false }).headline).toContain("E-posta bildirimleri açık");
  });
});

describe("when a provider is on, its package loads, and it still cannot start", () => {
  it("says the values were refused, not missing, and where the godmin corrects and tests them", () => {
    const text = buildMailStatusText(off({ providerConfigured: true, activeProvider: "azure", pending: 2 }));
    expect(text.tone).toBe("off");
    expect(text.headline).toContain("Azure ile gönderim açık ama sağlayıcı girilen bilgilerle başlatılamadı");
    expect(text.headline).not.toContain("ayarlanmadı");
    expect(text.detail).toContain("Entegrasyonlar ekranında");
    expect(text.detail).toContain("Test e-postası gönder");
    expect(text.detail).toContain("2 planın postası bekliyor");
  });

  it("still reads when an older backend does not name the provider", () => {
    expect(buildMailStatusText(off({ providerConfigured: true })).headline).toContain("Seçilen sağlayıcı ile gönderim açık");
  });
});

describe("when a provider is configured", () => {
  it("names the provider, the sender and the three counts on one line", () => {
    const text = buildMailStatusText(VIEW);
    expect(text.tone).toBe("on");
    expect(text.headline).toBe(
      "E-posta bildirimleri açık: Azure, gönderen denetim@firma.example. Bekleyen: 3, hatalı: 0, süresi geçen: 0."
    );
    expect(text.detail).toBeNull();
  });

  it("writes the counts it was given, zero included", () => {
    expect(buildMailStatusText({ ...VIEW, pending: 0, failed: 2, expired: 9 }).headline).toContain(
      "Bekleyen: 0, hatalı: 2, süresi geçen: 9."
    );
  });

  it("calls each provider by its name", () => {
    expect(buildMailStatusText({ ...VIEW, provider: "azure" }).headline).toContain("açık: Azure,");
    expect(buildMailStatusText({ ...VIEW, provider: "gmail" }).headline).toContain("açık: Gmail,");
    expect(buildMailStatusText({ ...VIEW, provider: "smtp" }).headline).toContain("açık: SMTP,");
  });

  it("says so when the provider does not tell its sender or its name", () => {
    const text = buildMailStatusText({ ...VIEW, provider: null, senderAddress: "" });
    expect(text.headline).toContain("sağlayıcı bilinmiyor, gönderen adres bilinmiyor.");
  });

  it("asks for attention and says what to check when mails used their attempts up", () => {
    const text = buildMailStatusText({ ...VIEW, failed: 2 });
    expect(text.tone).toBe("attention");
    expect(text.detail).toContain("Hatalı: 2 planın postası 5 denemede de gönderilemedi");
    expect(text.detail).toContain("sağlayıcı ayarlarını ve alıcı adreslerini kontrol edin");
  });

  it("asks for attention and says the mails will not be sent when their window ran out", () => {
    const text = buildMailStatusText({ ...VIEW, expired: 3 });
    expect(text.tone).toBe("attention");
    expect(text.detail).toContain("Süresi geçen: 3 planın postası 48 saat içinde gönderilemediği için artık gönderilmeyecek (son 30 gün).");
  });

  it("uses the window and the look-back the server reports, not fixed numbers", () => {
    const text = buildMailStatusText({ ...VIEW, expired: 1, windowHours: 24, expiredDays: 14, failed: 1, maxAttempts: 3 });
    expect(text.detail).toContain("3 denemede");
    expect(text.detail).toContain("24 saat içinde");
    expect(text.detail).toContain("son 14 gün");
  });
});

describe("an unreadable answer", () => {
  it("says what could not be read, what it means and what to do, without claiming mail is on or off", () => {
    expect(MAIL_STATUS_UNREADABLE.headline).toBe("E-posta durumu okunamadı.");
    expect(MAIL_STATUS_UNREADABLE.detail).toContain("açık mı kapalı mı olduğu bu ekranda görünmüyor");
    expect(MAIL_STATUS_UNREADABLE.detail).toContain("Tekrar deneyin");
    expect(MAIL_STATUS_UNREADABLE.tone).toBe("attention");
  });
});
