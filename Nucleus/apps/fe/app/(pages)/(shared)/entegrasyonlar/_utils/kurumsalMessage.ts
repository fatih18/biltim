import { claimsRead, parseRequiredClaims } from "./kurumsalClaims";
import { type KurumsalPlan } from "./kurumsalHandoff";
import { ENV_LABEL, type KurumsalProfileView } from "./kurumsalTypes";
import { spMetadataFileName } from "./kurumsalDownload";
import type { HandoffMessage } from "./ssoHandoff";

/*
 * The ready message for the customer's SSO team, built from the environment
 * being edited: its method, user type and claim mapping. It answers the
 * team's integration form (user type, method, environment, custom claims) so
 * nobody has to meet. The screen's own address is left out on purpose: only
 * the address users open (the plan) appears.
 */

const IDENTITY_LINE =
  "T.C. kimlik numarası (turkishCitizenshipNumber) token'da ya da yanıtta istenmiyor; uygulama onu hiçbir zaman okumaz ve saklamaz.";

const httpLine = (plan: KurumsalPlan, what: string): string[] =>
  plan.verdict === "http"
    ? [`   Not: ${what} düz http ile başlıyor. Kurumsal SSO sisteminiz yalnız https adreslerini kabul ediyorsa lütfen bildirin; adresi buna göre değiştirelim.`]
    : [];

function userTypeLine(profile: KurumsalProfileView, role: string): string {
  if (profile.effective.userType === "external") {
    return `Kullanıcı tipi: External. Kurumsal sistemde doğrulanan kişinin hesabı ilk girişinde uygulamada kendiliğinden açılır (${role}).`;
  }
  return "Kullanıcı tipi: Internal. Giriş yalnız uygulamada önceden açılmış hesaplarla yapılır; kimse otomatik oluşturulmaz.";
}

function mappingLines(profile: KurumsalProfileView, claims: string[]): string[] {
  const { effective } = profile;
  const match = claims[profile.method === "saml" ? 0 : 1] ?? "";
  const domain = effective.matchDomain ? ` Değer bir kullanıcı adıysa sonuna @${effective.matchDomain} eklenir.` : "";
  const required = parseRequiredClaims(effective.requiredClaims).filter((claim) => claim.name);
  return [
    `Kullanıcı eşleşmesi: "${match}" alanı, uygulamadaki e-posta adresiyle karşılaştırılır.${domain}`,
    `Uygulamanın okuduğu alanlar: ${claims.join(", ")}.`,
    ...(required.length > 0 ? [`Giriş şartı olan alanlar: ${required.map((claim) => `${claim.name}=${claim.value}`).join("; ")}. Bu şartı taşımayan kişi giremez.`] : []),
    IDENTITY_LINE,
  ];
}

function numbered(lines: string[]): string[] {
  return lines.map((line, index) => `${index + 1}. ${line}`);
}

function oidcBody(plan: KurumsalPlan, profile: KurumsalProfileView, claims: string[], role: string): string[] {
  const env = ENV_LABEL[profile.id];
  const scopes = profile.effective.scopes || "openid profile email";
  return [
    ...numbered([
      "Entegrasyon yöntemi: OIDC (OpenID Connect), Authorization Code akışı, PKCE (S256). İstemci doğrulaması client secret ile yapılır.",
      `Ortam: ${env}. Bu mesajdaki bilgiler yalnız ${env} ortamı içindir.`,
      userTypeLine(profile, role),
      `Redirect URL (harfi harfine):\n   ${plan.redirectUri}\n   Adres sabit kalır; değişirse yeni adresin de tanımlanması gerekir.`,
      `Scope: ${scopes}`,
      ...mappingLines(profile, claims),
      "Çıkış (logout): sunucumuz IdP'nin çıkış adresine id_token_hint, client_id ve client_secret ile POST gönderir.",
      "id_token imzası IdP'nin yayınladığı anahtarlarla (RS256) doğrulanır.",
    ]).flatMap((line, index) => (index === 3 ? [line, ...httpLine(plan, "Redirect URL")] : [line])),
    "",
    `Bize dönmeniz gerekenler (${env} ortamı için):`,
    "- IdP temel adresi",
    "- Client ID",
    "- Client Secret (güvenli kanaldan; düz e-postayla değil)",
  ];
}

function samlBody(plan: KurumsalPlan, profile: KurumsalProfileView, claims: string[], role: string): string[] {
  const env = ENV_LABEL[profile.id];
  const entity = profile.effective.samlEntityId || "(ekteki SP metadata dosyasındaki Entity ID)";
  return [
    ...numbered([
      "Entegrasyon yöntemi: SAML 2.0, SP-initiated. İstek HTTP-Redirect, yanıt HTTP-POST ile gider.",
      `Ortam: ${env}. Bu mesajdaki bilgiler yalnız ${env} ortamı içindir.`,
      userTypeLine(profile, role),
      `Entity ID: ${entity}`,
      `ACS URL (harfi harfine):\n   ${plan.acsUri}`,
      "NameID biçimi: emailAddress.",
      "Assertion'lar RSA-SHA256 ile imzalanmalı; assertion şifrelemesi kapalı olmalı (uygulama şifreli assertion çözmez).",
      "Uygulama AuthnRequest'i imzalamaz: istemcide \"Client signature required\" kapalı olmalı.",
      ...mappingLines(profile, claims),
    ]).flatMap((line, index) => (index === 4 ? [line, ...httpLine(plan, "ACS URL")] : [line])),
    "",
    `Ekte: uygulamanın SP metadata dosyası (${spMetadataFileName(profile.id)}). SSO sisteminize içe aktarabilir ya da gerekirse düzenleyip bize geri gönderebilirsiniz.`,
    "",
    `Bize dönmeniz gereken (${env} ortamı için):`,
    "- IdP metadata XML'i (dosya ya da erişilebilir adresi)",
  ];
}

/** The message for one environment of the SSO team. */
export function kurumsalMessage(plan: KurumsalPlan, profile: KurumsalProfileView, roleLabel: string): HandoffMessage {
  const claims = claimsRead({
    method: profile.method,
    matchClaim: profile.effective.matchClaim,
    nameClaim: profile.effective.nameClaim,
    requiredClaims: profile.effective.requiredClaims,
    requireVerifiedEmail: profile.effective.requireVerifiedEmail,
  });
  const role = roleLabel ? `rol: ${roleLabel}` : "rol verilmez, Merkez Ekip atar";
  const saml = profile.method === "saml";
  const head = [
    "Merhaba,",
    "",
    `5S Denetim Sistemi için kurumsal SSO (${saml ? "SAML 2.0" : "OIDC"}) entegrasyonu rica ederiz. Entegrasyon formundaki sorular için bilgiler:`,
    "",
  ];
  const tail = [
    "",
    "Değerleri bu mesajı size gönderen, uygulamayı yöneten sistem yöneticisine iletin; değerler uygulamadaki ekrana girilir.",
    "Ağ: uygulama sunucusunun IdP adresine 443 portundan erişebilmesi gerekir.",
    "",
    "Teşekkürler.",
  ];
  const body = saml ? samlBody(plan, profile, claims, role) : oidcBody(plan, profile, claims, role);
  return {
    subject: `5S Denetim Sistemi - SSO (${saml ? "SAML" : "OIDC"}) entegrasyon bilgileri (${ENV_LABEL[profile.id]})`,
    body: [...head, ...body, ...tail].join("\n"),
  };
}
