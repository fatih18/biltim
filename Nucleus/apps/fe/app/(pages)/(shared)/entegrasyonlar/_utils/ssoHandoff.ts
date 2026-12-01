import { suggestedRedirectUri } from "./ssoSlots";

/*
 * What the godmin hands to the customer's identity team so the Entra app
 * registration needs no meeting: the address check, the redirect URI built
 * from the address the users open, and a ready message listing every setting
 * Entra asks for and the three values to send back.
 *
 * Entra accepts plain http only for localhost. The site runs on plain http on
 * a bare IP today, reached through a jump server, so the plan says what has to
 * happen first (a name and a certificate) and builds the https address that
 * will be used once it is done; the registration can be made beforehand.
 *
 * The scopes are the ones nucleus asks for (`openid email profile User.Read`,
 * authorization code flow, `response_mode=query`).
 */

export type AddressVerdict = "ok" | "loopback" | "http_name" | "http_ip" | "invalid";

export type HandoffPlan = {
  verdict: AddressVerdict;
  /** Where the users open the site today, as typed (scheme + host + port). */
  origin: string;
  /** The https address sign-in will use; "" while a name is still needed. */
  httpsOrigin: string;
  /** The redirect URI to register; a placeholder while a name is still needed. */
  redirectUri: string;
  /** False while the URI is a placeholder: nothing to save yet. */
  savable: boolean;
};

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);
const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;
export const NAME_PLACEHOLDER = "<alan-adi>";

/** The site address as typed, reduced to scheme + host + port; null when it is not an http(s) address. */
export function normalizeAddress(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  // A bare name is read as https; a bare IP as http, the only way it is ever served (no certificate names an IP).
  const bareScheme = IPV4.test(trimmed.split(/[:/]/)[0] ?? "") ? "http" : "https";
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `${bareScheme}://${trimmed}`;
  if (!URL.canParse(withScheme)) return null;
  const url = new URL(withScheme);
  return url.protocol === "https:" || url.protocol === "http:" ? url.origin : null;
}

function verdictOf(url: URL): AddressVerdict {
  if (url.protocol === "https:") return "ok";
  if (LOOPBACK.has(url.hostname)) return "loopback";
  return IPV4.test(url.hostname) || url.hostname.startsWith("[") ? "http_ip" : "http_name";
}

export function handoffPlan(address: string): HandoffPlan {
  const origin = normalizeAddress(address);
  if (!origin) return { verdict: "invalid", origin: "", httpsOrigin: "", redirectUri: "", savable: false };
  const url = new URL(origin);
  const verdict = verdictOf(url);
  if (verdict === "http_ip") {
    return { verdict, origin, httpsOrigin: "", redirectUri: suggestedRedirectUri(`https://${NAME_PLACEHOLDER}`), savable: false };
  }
  const httpsOrigin = verdict === "http_name" ? `https://${url.hostname}` : origin;
  return { verdict, origin, httpsOrigin, redirectUri: suggestedRedirectUri(httpsOrigin), savable: true };
}

/** The site address a stored redirect URI belongs to, so the screen opens on the address already agreed. */
export function addressOfRedirectUri(redirectUri: string): string {
  const trimmed = redirectUri.trim();
  return URL.canParse(trimmed) ? new URL(trimmed).origin : "";
}

export type HandoffMessage = { subject: string; body: string };

function prerequisite(plan: HandoffPlan): string[] {
  if (plan.verdict === "http_ip") {
    return [
      `0. Ön koşul: uygulama şu an ${plan.origin} adresinde düz http ile çalışıyor. Microsoft localhost dışında yalnız https adresleri kabul eder.`,
      "   Bu sunucu için bir iç alan adı (ör. 5s.firma.com.tr) ve kullanıcı cihazlarının güvendiği bir SSL sertifikası tanımlanmalıdır.",
      `   Sertifika sunucunun önündeki ters vekilde/yük dengeleyicide (443 -> ${plan.origin}) ya da sunucuda kurulabilir. Aynı iş iPad'lerin internetsiz açılmasını da sağlar.`,
      `   Alan adı belli olunca aşağıdaki adreste ${NAME_PLACEHOLDER} yerine o adı yazın ve bize bildirin.`,
      "",
    ];
  }
  if (plan.verdict === "http_name") {
    return [
      `0. Ön koşul: uygulama şu an ${plan.origin} adresinde düz http ile çalışıyor. Microsoft localhost dışında yalnız https adresleri kabul eder.`,
      `   Bu ad için kullanıcı cihazlarının güvendiği bir SSL sertifikası kurulmalı ve site ${plan.httpsOrigin} adresinden açılmalıdır (ters vekil/yük dengeleyici 443 -> ${plan.origin} yeterli).`,
      "",
    ];
  }
  return [];
}

/** The message for the identity team. The screen address is left out on purpose: it is only reachable through the jump server. */
export function handoffMessage(plan: HandoffPlan): HandoffMessage {
  const body = [
    "Merhaba,",
    "",
    "5S Denetim Sistemi'nde Microsoft ile giriş (Entra ID) için bir uygulama kaydı rica ederiz. Gereken ayarlar:",
    "",
    ...prerequisite(plan),
    "1. Entra ID > App registrations > New registration",
    "   - Name: 5S Denetim Sistemi",
    "   - Supported account types: Accounts in this organizational directory only (Single tenant)",
    '   - Redirect URI: platform "Web", adres (harfi harfine):',
    `     ${plan.redirectUri}`,
    "2. Authentication: başka platform, implicit grant ya da ID token gerekmez (authorization code akışı kullanılır).",
    "3. Certificates & secrets > New client secret (öneri: 24 ay).",
    "4. API permissions: Microsoft Graph > User.Read (Delegated). Uygulama openid, email, profile ve User.Read ister.",
    '   User.Read (Delegated) normalde yönetici onayı gerektirmez. Ancak kiracınızda kullanıcı onayı kapalıysa aynı sayfada "Grant admin consent for <kiracı adı>" düğmesine basılmalıdır; basılmazsa ilk girişte "Need admin approval" uyarısı çıkar.',
    "",
    "Bize dönmeniz gereken üç değer (Overview ekranından):",
    "- Directory (tenant) ID",
    "- Application (client) ID",
    "- Client secret Value (Secret ID değil)",
    "",
    "Üç değeri bu mesajı size gönderen, uygulamayı yöneten sistem yöneticisine iletin. Client secret'ı lütfen düz e-postayla değil güvenli bir kanaldan iletin; isterseniz değerleri sistem yöneticisi kendisi uygulamadaki ekrana girer.",
    "",
    "Sunucunun login.microsoftonline.com ve graph.microsoft.com adreslerine 443 portundan çıkışı açık olmalıdır.",
    "Yalnız uygulamada hesabı açılmış kişiler girebilir; eşleşme e-posta adresiyledir.",
    "",
    "Teşekkürler.",
  ].join("\n");
  return { subject: "5S Denetim Sistemi - Entra ID uygulama kaydı bilgileri", body };
}

/** A mailto: link that opens the reader's own mail program with the message filled in; nothing is sent by the site. */
export function mailtoHref(message: HandoffMessage): string {
  return `mailto:?subject=${encodeURIComponent(message.subject)}&body=${encodeURIComponent(message.body)}`;
}
