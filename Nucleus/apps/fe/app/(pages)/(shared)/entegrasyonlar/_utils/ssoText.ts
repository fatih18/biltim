import type { FieldText } from "./slotText";
import type { RedirectUriProblem, SsoKey } from "./ssoSlots";

/*
 * The words of the Microsoft sign-in settings screen. The screen is Turkish,
 * like every other screen of this product; the Entra names an IT department
 * reads off its own portal (Tenant ID, Client ID, Redirect URI) stay as Entra
 * prints them, so they can be matched field by field.
 */

export const FIELD_TEXT: Record<SsoKey, FieldText> = {
  tenantId: {
    label: "Tenant ID (Directory ID)",
    hint: "Entra ID > App registrations > uygulama > Overview > Directory (tenant) ID.",
    placeholder: "00000000-0000-0000-0000-000000000000",
  },
  clientId: {
    label: "Client ID (Application ID)",
    hint: "Aynı ekrandaki Application (client) ID.",
    placeholder: "00000000-0000-0000-0000-000000000000",
  },
  clientSecret: {
    label: "Client Secret",
    hint: "Certificates & secrets > Client secrets altındaki Value sütunu (Secret ID değil). Kaydedildikten sonra bir daha gösterilmez.",
    placeholder: "Yeni değeri yapıştırın",
  },
  redirectUri: {
    label: "Redirect URI",
    hint: "Entra'da Authentication > Web > Redirect URIs altına harfi harfine aynı yazılmalı.",
    placeholder: "https://5s.ornek.com/auth/oauth/microsoft/callback",
  },
};

export const REDIRECT_PROBLEM_TEXT: Record<Exclude<RedirectUriProblem, null>, string> = {
  invalid: "Geçerli bir adres değil. https:// ile başlayan tam adresi yazın.",
  not_https:
    "Microsoft, localhost dışındaki adresler için yalnız https kabul eder. Site düz http üzerinden açıldığı sürece Microsoft ile giriş çalışmaz; müşteri bilgi işleminin siteye bir alan adı ve sertifika (HTTPS) kurması gerekir.",
  wrong_path: "Adres /auth/oauth/microsoft/callback ile bitmeli; başka bir yola dönen kod okunmaz.",
};

export const GUID_WARNING = "Entra'nın verdiği kimlikler 8-4-4-4-12 biçiminde bir GUID'dir; değeri kontrol edin.";

/** The readiness line under the title. */
export function readinessText(missing: readonly SsoKey[]): { ready: boolean; headline: string; detail: string } {
  if (missing.length === 0) {
    return {
      ready: true,
      headline: "Microsoft ile giriş açık",
      detail: "Giriş sayfasında \"Microsoft ile giriş yap\" düğmesi görünüyor. Yalnız Kullanıcılar ekranında hesabı açılmış kişiler girebilir.",
    };
  }
  return {
    ready: false,
    headline: "Microsoft ile giriş kapalı",
    detail: `Eksik: ${missing.map((key) => FIELD_TEXT[key].label).join(", ")}. Dördü de girilene kadar giriş sayfasında düğme görünmez.`,
  };
}

/** The Microsoft connection test (testResult.ts reads the verdict). */
export const TEST_TEXT = {
  ok: "Microsoft bu Tenant ID, Client ID ve Client Secret'ı kabul etti.",
  failed:
    "Microsoft bilgileri kabul etmedi. Tenant ID, Client ID ve Client Secret'ın (Value sütunu) Entra'daki ile aynı olduğunu ve secret'ın süresinin dolmadığını kontrol edin.",
  unreachable:
    "Sunucu Microsoft'a ulaşamadı ya da cevap okunamadı. Sunucunun login.microsoftonline.com ve graph.microsoft.com adreslerine (443) çıkışı açık olmalı; bunu müşteri bilgi işlemi açar.",
};
