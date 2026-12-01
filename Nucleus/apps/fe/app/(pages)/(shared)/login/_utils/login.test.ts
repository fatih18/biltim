import { describe, expect, test } from "bun:test";
import { loginErrorText } from "./loginErrorText";
import { ssoLoginErrorText } from "./ssoLoginError";

describe("ssoLoginErrorText", () => {
  test("no error, no sentence", () => {
    expect(ssoLoginErrorText(null)).toBeNull();
    expect(ssoLoginErrorText("")).toBeNull();
  });

  test("known codes get their own sentence", () => {
    expect(ssoLoginErrorText("user_not_found")).toContain("Merkez Ekip");
    expect(ssoLoginErrorText("sso_not_configured")).toContain("henüz kurulmadı");
    expect(ssoLoginErrorText("account_locked")).toContain("kilitli");
  });

  test("Microsoft's own prose is never shown", () => {
    const text = ssoLoginErrorText("AADSTS50020: User account from identity provider does not exist");
    expect(text).not.toContain("AADSTS");
    expect(text).toContain("tamamlanamadı");
  });

  test("an unknown account_ reason reads as an inactive account", () => {
    expect(ssoLoginErrorText("account_deleted")).toContain("pasif");
  });
});

describe("loginErrorText", () => {
  test("rate limit says how long", () => {
    // The server adds retryAfter to its refusal; BaseErrorResponse does not declare it.
    const twoMinutes = { message: "Too many requests", retryAfter: 120 };
    const thirtySeconds = { message: "Too many requests", retryAfter: 30 };
    expect(loginErrorText(twoMinutes, 429)).toContain("2 dakika");
    expect(loginErrorText([thirtySeconds], 429)).toContain("30 saniye");
    expect(loginErrorText({ message: "rate limit" }, 429)).toContain("birkaç dakika");
  });

  test("wrong password, lock, network", () => {
    expect(loginErrorText({ message: "Invalid email or password" }, 401)).toBe("E-posta veya şifre hatalı.");
    expect(loginErrorText({ message: "Account is locked" }, 403)).toContain("kilitli");
    expect(loginErrorText("Failed to fetch", null)).toContain("Sunucuya ulaşılamadı");
    expect(loginErrorText(null, null)).toBe("Giriş yapılamadı. Lütfen tekrar deneyin.");
  });
});
