import type { FieldText } from "./slotText";
import type { ProfileKey } from "./kurumsalTypes";

/*
 * The words of the corporate SSO value boxes. The screen is Turkish like every
 * other screen of this product; the names an SSO team reads off its own console
 * (Client ID, Redirect URL, Entity ID, ACS URL, NameID, claim) stay as that team
 * prints them. Every hint says what to enter, so no meeting is needed.
 */

export type TextKey = Exclude<ProfileKey, "method" | "requireVerifiedEmail" | "samlIdpMetadata" | "userType" | "defaultRole">;

export const KURUMSAL_FIELD_TEXT: Record<TextKey, FieldText> = {
  issuer: {
    label: "IdP adresi",
    hint: "SSO ekibinin bu ortam için verdiği temel adres. Ekran bu adresin altındaki /.well-known/openid-configuration belgesini okur; adresin sonuna bunu yazmayın.",
    placeholder: "https://sso.kurum.com.tr/idp",
  },
  clientId: { label: "Client ID", hint: "SSO ekibinin bu uygulama için verdiği Client ID.", placeholder: "5s-denetim" },
  clientSecret: {
    label: "Client Secret",
    hint: "SSO ekibinin güvenli kanaldan ilettiği Client Secret. Kaydedildikten sonra bir daha gösterilmez.",
    placeholder: "Yeni değeri yapıştırın",
  },
  redirectUri: {
    label: "Redirect URL",
    hint: "IdP'nin girişten sonra kişiyi geri gönderdiği adres. IdP'deki kayıtla harfi harfine aynı olmalı; Uygulama kaydı bölümünden kaydedin.",
    placeholder: "https://5s.kurum.com.tr/auth/kurumsal/callback",
  },
  scopes: { label: "Scope listesi", hint: "Boş bırakılırsa openid profile email kullanılır. Değiştirmeniz gerekmez.", placeholder: "openid profile email" },
  logoutUrl: {
    label: "Çıkış adresi",
    hint: "Boş bırakılırsa IdP adresinden türetilir. Yalnız SSO ekibi farklı bir çıkış adresi verdiyse yazın.",
    placeholder: "https://sso.kurum.com.tr/idp/protocol/openid-connect/logout",
  },
  authorizationUrl: {
    label: "Authorization adresi",
    hint: "Yalnız IdP keşif belgesi sunmuyorsa doldurun. Üç adres (Authorization, Token, JWKS) birlikte girilir.",
    placeholder: "https://sso.kurum.com.tr/idp/auth",
  },
  tokenUrl: { label: "Token adresi", hint: "Yalnız IdP keşif belgesi sunmuyorsa doldurun.", placeholder: "https://sso.kurum.com.tr/idp/token" },
  jwksUrl: {
    label: "JWKS adresi",
    hint: "IdP'nin imza anahtarlarını yayınladığı adres. Yalnız IdP keşif belgesi sunmuyorsa doldurun.",
    placeholder: "https://sso.kurum.com.tr/idp/certs",
  },
  samlEntityId: {
    label: "Entity ID",
    hint: "Bu uygulamanın SAML kimliği. Boş bırakılırsa aşağıda yazan değer kullanılır; SSO ekibi başka bir değer istediyse yazın, SP metadata dosyası onu taşır.",
    placeholder: "https://5s.kurum.com.tr/auth/kurumsal/saml",
  },
  samlAcsUrl: {
    label: "ACS URL",
    hint: "IdP'nin SAML yanıtını gönderdiği adres. IdP'deki kayıtla harfi harfine aynı olmalı; Uygulama kaydı bölümünden kaydedin.",
    placeholder: "https://5s.kurum.com.tr/auth/kurumsal/saml/acs",
  },
  matchClaim: {
    label: "Kişiyi tanıyan alan",
    hint: "Kişinin bu uygulamadaki e-posta adresini taşıyan alan. Boş bırakılırsa OIDC'de email, SAML'de NameID kullanılır.",
    placeholder: "email",
  },
  matchDomain: {
    label: "Eklenecek alan adı",
    hint: "Yalnız IdP e-posta yerine kullanıcı adı veriyorsa (ör. ahmet.yilmaz): sonuna @ ile eklenecek alan adı.",
    placeholder: "kurum.com.tr",
  },
  nameClaim: {
    label: "Ad soyad alanı",
    hint: "İsteğe bağlı. Yeni açılan hesabın adını taşıyan alan; boşsa IdP'nin standart ad alanları denenir.",
    placeholder: "name",
  },
  requiredClaims: {
    label: "Zorunlu claim'ler",
    hint: "İsteğe bağlı. Her satıra bir şart yazın: alan=değer. Bu şartları taşımayan kişi giremez.",
    placeholder: "groups=5s-kullanicilari",
  },
};

export const KURUMSAL_DELETE_TEXT: Record<TextKey, string> = {
  issuer: "IdP adresi silinir; yeni bir adres girilene kadar bu ortamda OIDC girişi çalışmaz.",
  clientId: "Client ID silinir; yeniden girilene kadar bu ortamda OIDC girişi çalışmaz.",
  clientSecret: "Client Secret silinir ve geri getirilemez; yeniden girilene kadar bu ortamda OIDC girişi çalışmaz.",
  redirectUri: "Redirect URL silinir; yeniden girilene kadar bu ortamda OIDC girişi çalışmaz.",
  scopes: "Scope listesi silinir; varsayılan openid profile email kullanılır.",
  logoutUrl: "Çıkış adresi silinir; IdP adresinden türetilen adres kullanılır.",
  authorizationUrl: "Elle girilen Authorization adresi silinir; IdP keşif belgesinden okunur.",
  tokenUrl: "Elle girilen Token adresi silinir; IdP keşif belgesinden okunur.",
  jwksUrl: "Elle girilen JWKS adresi silinir; IdP keşif belgesinden okunur.",
  samlEntityId: "Entity ID silinir; uygulamanın varsayılan Entity ID'si kullanılır. IdP'deki kayıt eskisiyse giriş durur.",
  samlAcsUrl: "ACS URL silinir; yeniden kaydedilene kadar SP metadata dosyası indirilemez.",
  matchClaim: "Eşleşme alanı silinir; varsayılan (OIDC'de email, SAML'de NameID) kullanılır.",
  matchDomain: "Eklenecek alan adı silinir; alan olduğu gibi e-posta sayılır.",
  nameClaim: "Ad soyad alanı silinir; standart ad alanları denenir.",
  requiredClaims: "Zorunlu claim'ler silinir; dizindeki herkes (External'da hesabı açılmak üzere) girebilir.",
};

/** The Turkish name of a missing part as the server names it. */
export function missingLabel(name: string): string {
  const known = Object.entries(KURUMSAL_FIELD_TEXT).find(([key]) => key === name);
  if (known) return known[1].label;
  return name === "samlIdpMetadata" || name === "idpMetadata" ? "IdP metadata" : name;
}

/** Names the addresses the server cannot use; empty when there is none. */
export function invalidText(names: string[]): string {
  if (names.length === 0) return "";
  const path = names.includes("samlAcsUrl") ? " ACS URL /auth/kurumsal/saml/acs ile bitmeli." : "";
  return `Geçersiz adres: ${names.map(missingLabel).join(", ")}. http:// ya da https:// ile başlayan tam adres yazın.${path}`;
}
