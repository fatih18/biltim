/*
 * Why a Microsoft sign-in came back to /login. nucleus redirects every OAuth
 * failure here as `?error=<code>` (be-nucleus `authentication.oauth.errorRedirectUrl`);
 * Biltim's own gate adds `sso_not_configured` (be-nucleus/src/sso/gate.ts).
 * Microsoft itself may also send its own `error_description` text through the
 * same parameter; that is never shown as prose, only the generic sentence.
 */

const INACTIVE = "Hesabınız pasif. Lütfen yöneticinizle iletişime geçin.";

const TEXT: Partial<Record<string, string>> = {
  sso_not_configured:
    "Microsoft ile giriş bu sistemde henüz kurulmadı. E-posta ve şifrenizle giriş yapın; kurulum için yöneticinize başvurun.",
  user_not_found:
    "Bu Microsoft hesabına ait bir kullanıcı yok. Merkez Ekip'ten, Microsoft'taki e-posta adresinizle bir hesap açmasını isteyin.",
  email_not_verified:
    "Microsoft bu hesabın e-posta adresini doğrulanmış olarak bildirmedi, bu yüzden mevcut hesapla eşleştirilmedi. Yöneticinize başvurun.",
  account_locked: "Hesabınız kilitli. Lütfen yöneticinizle iletişime geçin.",
  account_inactive: INACTIVE,
  invalid_state:
    "Giriş isteğinin süresi doldu ya da tarayıcı çerezi kayboldu. Sayfayı yenileyip Microsoft ile tekrar giriş yapın.",
  missing_code_or_state: "Microsoft'tan eksik bir cevap geldi. Tekrar deneyin.",
  token_exchange_failed:
    "Microsoft girişi doğrulanamadı. Sorun sürerse yöneticiniz Entegrasyonlar ekranında bilgileri ve bağlantıyı kontrol etmeli.",
  provider_mismatch: "Giriş isteği eşleşmedi. Tekrar deneyin.",
  server_error: "Sunucuda bir sorun oluştu. Biraz sonra tekrar deneyin.",
};

const GENERIC =
  "Microsoft ile giriş tamamlanamadı. Tekrar deneyin; sorun sürerse yöneticinize başvurun.";

/** The sentence for a `?error=` value; null when there is none. */
export function ssoLoginErrorText(code: string | null): string | null {
  const value = (code ?? "").trim();
  if (!value) return null;
  const known = TEXT[value];
  if (known) return known;
  return /^account_/.test(value) ? INACTIVE : GENERIC;
}
