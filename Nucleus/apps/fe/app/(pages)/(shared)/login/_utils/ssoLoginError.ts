/*
 * Why a corporate or Microsoft sign-in came back to /login. nucleus redirects
 * every OAuth failure here as `?error=<code>` (be-nucleus
 * `authentication.oauth.errorRedirectUrl`); Biltim's own gate adds
 * `sso_not_configured` (be-nucleus/src/sso/gate.ts) and the corporate (OIDC)
 * routes add the `kurumsal_*` codes. The identity provider may also send its
 * own error text through the same parameter; that is never shown as prose, and
 * a code is never printed either, only the sentence.
 */

const INACTIVE = "Hesabınız pasif. Lütfen yöneticinizle iletişime geçin.";
const SETUP_SCREEN = "Entegrasyonlar > Kurumsal SSO";

const TEXT: Partial<Record<string, string>> = {
  sso_not_configured:
    "Microsoft ile giriş bu sistemde henüz kurulmadı. E-posta ve şifrenizle giriş yapın; kurulum için yöneticinize başvurun.",
  kurumsal_not_configured: `Kurumsal giriş bu sistemde henüz kurulmadı. E-posta ve şifrenizle giriş yapın; kurulum için yöneticiniz ${SETUP_SCREEN} ekranını doldurmalı.`,
  kurumsal_discovery: `Kurumsal giriş sistemine ulaşılamadı. Biraz sonra tekrar deneyin; sorun sürerse yöneticiniz ${SETUP_SCREEN} ekranında adresi kontrol etmeli.`,
  kurumsal_server:
    "Kurumsal girişte sunucuda bir sorun oluştu. Biraz sonra tekrar deneyin; sorun sürerse yöneticinize başvurun.",
  kurumsal_idp_error:
    "Kurumsal sistem girişi kabul etmedi. Tekrar deneyin; sorun sürerse yöneticinize başvurun.",
  kurumsal_state:
    "Giriş isteğinin süresi doldu ya da tarayıcı çerezi kayboldu. Sayfayı yenileyip kurumsal hesapla tekrar giriş yapın.",
  kurumsal_token: `Kurumsal giriş doğrulanamadı. Tekrar deneyin; sorun sürerse yöneticiniz ${SETUP_SCREEN} ekranında istemci bilgilerini kontrol etmeli.`,
  kurumsal_id_token: `Kurumsal sistemden gelen kimlik bilgisi doğrulanamadı. Tekrar deneyin; sorun sürerse yöneticiniz ${SETUP_SCREEN} ekranındaki ayarları kontrol etmeli.`,
  kurumsal_no_subject:
    "Kurumsal sistem hesabınız için bir kimlik göndermedi. Yöneticinize başvurun.",
  kurumsal_no_email: `Kurumsal hesabınızda, seçilen eşleştirme alanında e-posta adresi yok. Yöneticinize başvurun; eşleştirme alanını ${SETUP_SCREEN} ekranından değiştirebilir.`,
  kurumsal_email_not_verified: `Kurumsal sistem e-posta adresinizi doğrulanmış olarak bildirmedi, bu yüzden mevcut hesapla eşleştirilmedi. Kurumsal dizin adresleri hiç doğrulanmış işaretlemiyorsa yöneticiniz ${SETUP_SCREEN} ekranında "Doğrulanmış e-posta şartı"nı kapatabilir.`,
  kurumsal_saml_metadata: `Kurumsal giriş için SAML IdP metadata'sı eksik ya da okunamıyor. Yöneticiniz ${SETUP_SCREEN} ekranında metadata'yı yeniden okutup kaydetmeli.`,
  kurumsal_saml_response:
    "Kurumsal sistemin SAML yanıtı okunamadı. Tekrar deneyin; sorun sürerse yöneticiniz kurumsal sistem ekibiyle ACS adresini ve yanıt biçimini kontrol etmeli.",
  kurumsal_saml_signature: `Kurumsal sistemin SAML yanıtının imzası doğrulanamadı. Yöneticiniz kurumsal sistem ekibinden güncel IdP metadata'sını isteyip ${SETUP_SCREEN} ekranına kaydetmeli.`,
  kurumsal_saml_expired:
    "Kurumsal sistemin SAML yanıtının süresi dolmuş ya da henüz başlamamış görünüyor. Genellikle sunucu saati yanlıştır: yöneticiniz sunucunun saatini kontrol etmeli, sonra tekrar deneyin.",
  kurumsal_saml_audience: `SAML yanıtı bu uygulama için üretilmemiş: Entity ID ya da ACS adresi kurumsal sistemdeki kayıtla uyuşmuyor. Yöneticiniz ${SETUP_SCREEN} ekranındaki değerleri kurumsal sistem ekibine göndermeli ve kaydı eşitlemeli.`,
  kurumsal_saml_encrypted:
    "Kurumsal sistem SAML yanıtını şifreli gönderdi, uygulama şifreli yanıtı çözmez. Yöneticiniz kurumsal sistem ekibinden bu uygulama için assertion şifrelemesini kapatmasını istemeli.",
  kurumsal_claim_required:
    "Kurumsal hesabınızda bu uygulamaya giriş için gereken özellik ya da grup yok. Yöneticinize başvurun; kurumsal sistem ekibinden hesabınıza bu özelliğin eklenmesini isteyebilir.",
  kurumsal_identifier_tckn: `Kurumsal sistem hesabınızı bir T.C. kimlik numarasıyla tanıttı; kimlik numarası hiçbir yerde saklanmaz, bu yüzden giriş reddedildi. Yöneticinize başvurun; ${SETUP_SCREEN} ekranından başka bir eşleştirme alanı ya da NameID biçimi seçebilir.`,
  kurumsal_account_create:
    "Kurumsal hesabınız için uygulamada hesap açılamadı. Tekrar deneyin; sorun sürerse yöneticinize başvurun.",
  user_not_found:
    "Bu kurumsal ya da Microsoft hesabına ait bir kullanıcı yok. Merkez Ekip'ten, hesabınızdaki e-posta adresiyle bir kullanıcı açmasını isteyin.",
  email_not_verified:
    "Kurumsal ya da Microsoft hesabı e-posta adresini doğrulanmış olarak bildirmedi, bu yüzden mevcut hesapla eşleştirilmedi. Yöneticinize başvurun.",
  account_locked: "Hesabınız kilitli. Lütfen yöneticinizle iletişime geçin.",
  account_inactive: INACTIVE,
  invalid_state:
    "Giriş isteğinin süresi doldu ya da tarayıcı çerezi kayboldu. Sayfayı yenileyip tekrar giriş yapın.",
  missing_code_or_state: "Giriş sistemi eksik bir cevap gönderdi. Tekrar deneyin.",
  token_exchange_failed:
    "Giriş doğrulanamadı. Sorun sürerse yöneticiniz Entegrasyonlar ekranında bilgileri ve bağlantıyı kontrol etmeli.",
  provider_mismatch: "Giriş isteği eşleşmedi. Tekrar deneyin.",
  server_error: "Sunucuda bir sorun oluştu. Biraz sonra tekrar deneyin.",
};

const GENERIC =
  "Giriş tamamlanamadı. Tekrar deneyin; sorun sürerse yöneticinize başvurun.";

/** The sentence for a `?error=` value; null when there is none. */
export function ssoLoginErrorText(code: string | null): string | null {
  const value = (code ?? "").trim();
  if (!value) return null;
  const known = TEXT[value];
  if (known) return known;
  return /^account_/.test(value) ? INACTIVE : GENERIC;
}
