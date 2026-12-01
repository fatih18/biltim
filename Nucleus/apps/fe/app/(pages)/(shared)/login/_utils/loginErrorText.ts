import type { BaseErrorResponse } from "nucleus-core-ts/client";

/** What `onErrorHandle` hands over: one refusal, a list of them, or a bare message. */
export type LoginError = BaseErrorResponse | BaseErrorResponse[] | string | null | undefined;

function firstError(error: LoginError): BaseErrorResponse | null {
  if (!error || typeof error === "string") return null;
  return Array.isArray(error) ? (error[0] ?? null) : error;
}

function rawMessage(error: LoginError): string {
  if (typeof error === "string") return error;
  const first = firstError(error);
  return typeof first?.message === "string" ? first.message : "";
}

/** Seconds the server says the block lasts, when it says so. */
function retryAfterOf(error: LoginError): number | null {
  const first = firstError(error);
  if (!first || !("retryAfter" in first)) return null;
  const seconds = first.retryAfter;
  return typeof seconds === "number" && Number.isFinite(seconds) && seconds > 0 ? seconds : null;
}

/** Turns a refusal into something the person at the keyboard can act on. */
export function loginErrorText(error: LoginError, code?: number | null): string {
  const raw = rawMessage(error);

  // 429 is the one people hit without doing anything wrong: five attempts in
  // fifteen minutes locks the account's own bucket, and saying "wrong password"
  // there would send them off to reset a password that is fine. The server
  // says how long the block lasts (retryAfter, in seconds), so say it.
  if (code === 429 || /too many|rate limit/i.test(raw)) {
    const retryAfter = retryAfterOf(error);
    const wait = retryAfter
      ? retryAfter >= 60
        ? `${Math.ceil(retryAfter / 60)} dakika`
        : `${Math.ceil(retryAfter)} saniye`
      : null;
    return wait
      ? `Çok fazla giriş denemesi yapıldı. ${wait} sonra tekrar deneyin.`
      : "Çok fazla giriş denemesi yapıldı. Lütfen birkaç dakika bekleyip tekrar deneyin.";
  }
  if (/invalid email or password|invalid credentials/i.test(raw)) return "E-posta veya şifre hatalı.";
  if (/locked/i.test(raw)) return "Hesabınız kilitli. Lütfen yöneticinizle iletişime geçin.";
  if (/not verified|verify/i.test(raw)) return "E-posta adresiniz henüz doğrulanmamış.";
  if (/failed to fetch|network/i.test(raw)) return "Sunucuya ulaşılamadı. Bağlantınızı kontrol edip tekrar deneyin.";
  return raw || "Giriş yapılamadı. Lütfen tekrar deneyin.";
}
