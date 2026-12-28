import { invalidText, missingLabel } from "./kurumsalFieldText";
import { idpFailureText } from "./kurumsalSamlText";
import type { KurumsalTestView } from "./kurumsalResults";
import { profileOf, type KurumsalView } from "./kurumsalSettings";
import { ENV_LABEL, type KurumsalProfileView } from "./kurumsalTypes";
import { whoSignsIn } from "./kurumsalUserText";

/*
 * The words of the corporate SSO (OIDC / SAML) section: the status box, the
 * switches and the connection test. Every text says what to enter and what to
 * do when something fails, so the customer's administrators need no meeting.
 */

export const KURUMSAL_SWITCH_TEXT = {
  enabled: {
    label: "Kurumsal girişi aç",
    on: "Açık: giriş sayfasında kurumsal giriş düğmesi görünür.",
    off: "Kapalı: değerler kayıtlı kalır ama giriş sayfasında düğme görünmez. Önce bağlantıyı deneyin, sonra açın.",
  },
  requireVerifiedEmail: {
    label: "Doğrulanmış e-posta şartı",
    on: "Açık: IdP e-postayı doğrulanmış (email_verified true) bildirmezse giriş reddedilir. Önerilen ayardır.",
    off: "Kapalı: doğrulanmamış e-posta da kabul edilir. Yalnız kurum dizini adresleri hiçbir zaman doğrulanmış işaretlemiyorsa kapatın.",
  },
};

export type ReadinessText = { ready: boolean; headline: string; detail: string };

/** The status box: the four states of the environment in use. */
export function kurumsalReadiness(view: KurumsalView): ReadinessText {
  const active = profileOf(view, null);
  const env = ENV_LABEL[active.id];
  if (!view.storeAvailable) {
    return {
      ready: false,
      headline: "Kurumsal giriş kaydedilemiyor",
      detail:
        "Sunucuda değerleri saklayan şifreleme anahtarı yok. Bu ekranın çözemediği tek durum: sistem yöneticisinin sunucuyu bu anahtarla yapılandırması gerekir; sonra bu ekrandan devam edin.",
    };
  }
  const invalid = invalidText(active.invalid);
  if (!active.ready) {
    const parts = [active.missing.length > 0 ? `Eksik: ${active.missing.map(missingLabel).join(", ")}.` : "", invalid].filter(Boolean);
    const missing = parts.join(" ") || "Ayarlar tamam değil.";
    return {
      ready: false,
      headline: `Kurumsal giriş kapalı: ${env} ortamı eksik`,
      detail: `Kullanımdaki ortam ${env}. ${missing} Hepsi girilip giriş açılana kadar giriş sayfasında düğme görünmez.`,
    };
  }
  if (!view.enabled) {
    return {
      ready: false,
      headline: `${env} ortamı tamam, giriş kapalı`,
      detail: invalid || "Tüm değerler kayıtlı. Bağlantıyı deneyin, sonra \"Kurumsal girişi aç\" anahtarını açın.",
    };
  }
  return {
    ready: true,
    headline: `Kurumsal giriş açık (${env} ortamı)`,
    detail: [`Giriş sayfasında kurumsal giriş düğmesi görünüyor. ${whoSignsIn(active.effective.userType)}`, invalid].filter(Boolean).join(" "),
  };
}

export type TestText = { ok: boolean; headline: string; detail: string };

const FAILURE_TEXT: Record<string, { headline: string; detail: string }> = {
  discovery_unreachable: {
    headline: "IdP adresine ulaşılamadı",
    detail:
      "Sunucu IdP adresini açamadı. Adresi kontrol edin (https://, doğru ad ve varsa yol) ve uygulama sunucusunun IdP adresine 443 portundan erişebildiğini müşteri bilgi işleminden doğrulayın.",
  },
  discovery_invalid: {
    headline: "Geçerli bir OIDC keşif belgesi okunamadı",
    detail:
      "IdP adresinin altındaki /.well-known/openid-configuration geçerli bir belge vermedi; adresin https:// ile başlayan tam adres olduğunu kontrol edin. SSO ekibinden doğru temel adresi isteyin; IdP keşif belgesi sunmuyorsa Authorization, Token ve JWKS adreslerini elle girin.",
  },
  jwks_unreachable: {
    headline: "İmza anahtarlarına ulaşılamadı",
    detail: "IdP'nin imza anahtarı adresi (JWKS) açılamadı. Sunucunun o adrese 443 portundan erişebildiğini kontrol edin; adresi elle girdiyseniz doğruluğuna bakın.",
  },
  jwks_invalid: {
    headline: "İmza anahtarı adresi geçerli bir anahtar listesi vermedi",
    detail: "JWKS adresi anahtar listesi dönmüyor. SSO ekibinden doğru JWKS adresini isteyip JWKS adresi alanına yazın.",
  },
};

const NO_KEY_TEXT = {
  headline: "İmza anahtarı bulunamadı",
  detail: "IdP'ye ulaşıldı ama kullanılabilir imza anahtarı (RS256) yok. SSO ekibine IdP'nin RS256 ile imzalama yaptığını ve anahtarlarını yayınladığını sorun.",
};

function samlTestText(test: KurumsalTestView): TestText {
  if (test.ok) {
    return {
      ok: true,
      headline: "IdP metadata'sı okundu",
      detail: "Sunucu kayıtlı metadata'yı okudu. Gerçek denetim bir girişle yapılır: gizli pencerede kurumsal hesapla giriş yapıp sonucu görün.",
    };
  }
  return { ok: false, headline: "IdP metadata'sı okunamadı", detail: idpFailureText(test.code) };
}

/** The connection test: one sentence per failure saying what is wrong and what to do. */
export function kurumsalTestText(test: KurumsalTestView): TestText {
  if (test.method === "saml") return samlTestText(test);
  if (test.ok) {
    const how = test.mode === "manual" ? "elle girilen adreslerle" : "keşif belgesiyle";
    return {
      ok: true,
      headline: "IdP'ye ulaşıldı",
      detail: `Sunucu IdP'yi ${how} okudu ve ${test.signingKeys} imza anahtarı buldu. Giriş açılmadan önce bu deneme yeşil olmalı.`,
    };
  }
  const known = FAILURE_TEXT[test.code];
  const text = known ?? (test.code === "" ? NO_KEY_TEXT : { headline: "Bağlantı denemesi başarısız", detail: "Adresleri kontrol edip yeniden deneyin." });
  const extra = test.detail ? ` Teknik ayrıntı: ${test.detail}` : "";
  return { ok: false, headline: text.headline, detail: `${text.detail}${extra}` };
}

/** What switching the environment in use means, said before it is done. */
export function activateText(target: KurumsalProfileView, enabled: boolean): { title: string; message: string } {
  const env = ENV_LABEL[target.id];
  const incomplete = target.ready ? "" : ` ${env} ortamının ayarları tamam değil; bu yüzden giriş çalışmaz.`;
  return {
    title: `${env} ortamı kullanıma alınsın mı?`,
    message: enabled
      ? `Kurumsal giriş açık: kullanıcılar bu andan itibaren ${env} ortamındaki kimlik sağlayıcıyla giriş yapar.${incomplete}`
      : `Kurumsal giriş kapalı; ${env} ortamı, giriş açıldığında kullanılacak ortam olur.${incomplete}`,
  };
}
