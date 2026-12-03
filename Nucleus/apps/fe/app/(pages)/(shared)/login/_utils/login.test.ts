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
    expect(ssoLoginErrorText("kurumsal_state")).toContain("süresi doldu");
    expect(ssoLoginErrorText("account_locked")).toContain("kilitli");
  });

  test("the identity provider's own prose is never shown", () => {
    const text = ssoLoginErrorText("AADSTS50020: User account from identity provider does not exist");
    expect(text).not.toContain("AADSTS");
    expect(text).toContain("tamamlanamadı");
  });

  test("shared nucleus codes are provider-neutral", () => {
    for (const code of ["user_not_found", "email_not_verified"]) {
      expect(ssoLoginErrorText(code)?.toLowerCase()).toContain("kurumsal ya da microsoft hesabı");
    }
    for (const code of ["invalid_state", "missing_code_or_state", "token_exchange_failed", "provider_mismatch"]) {
      expect(ssoLoginErrorText(code)).not.toContain("Microsoft");
    }
    expect(ssoLoginErrorText("server_error")).toContain("Sunucuda");
  });

  test("every kurumsal code has its own sentence and never prints the code", () => {
    const codes = [
      "kurumsal_not_configured",
      "kurumsal_discovery",
      "kurumsal_server",
      "kurumsal_idp_error",
      "kurumsal_state",
      "kurumsal_token",
      "kurumsal_id_token",
      "kurumsal_no_subject",
      "kurumsal_no_email",
      "kurumsal_email_not_verified",
      "kurumsal_saml_metadata",
      "kurumsal_saml_response",
      "kurumsal_saml_signature",
      "kurumsal_saml_expired",
      "kurumsal_saml_audience",
      "kurumsal_saml_encrypted",
      "kurumsal_claim_required",
      "kurumsal_identifier_tckn",
      "kurumsal_account_create",
    ];
    const seen = new Set<string>();
    for (const code of codes) {
      const text = ssoLoginErrorText(code);
      expect(text).not.toBeNull();
      expect(text).not.toContain("kurumsal_");
      expect(text).not.toContain("tamamlanamadı");
      seen.add(text ?? "");
    }
    expect(seen.size).toBe(codes.length);
  });

  test("setup problems name the administrator's screen", () => {
    for (const code of ["kurumsal_not_configured", "kurumsal_discovery", "kurumsal_token", "kurumsal_id_token"]) {
      expect(ssoLoginErrorText(code)).toContain("Entegrasyonlar > Kurumsal SSO");
    }
  });

  test("an unverified corporate e-mail points to the verification switch", () => {
    const text = ssoLoginErrorText("kurumsal_email_not_verified");
    expect(text).toContain("doğrulanmış olarak bildirmedi");
    expect(text).toContain("Doğrulanmış e-posta şartı");
    expect(text).toContain("Entegrasyonlar > Kurumsal SSO");
  });

  test("a corporate account without an e-mail says so", () => {
    expect(ssoLoginErrorText("kurumsal_no_email")).toContain("e-posta adresi yok");
  });

  test("each SAML sentence says what to do", () => {
    expect(ssoLoginErrorText("kurumsal_saml_expired")).toContain("sunucu saati");
    expect(ssoLoginErrorText("kurumsal_saml_audience")).toContain("Entity ID");
    expect(ssoLoginErrorText("kurumsal_saml_audience")).toContain("ACS");
    expect(ssoLoginErrorText("kurumsal_saml_encrypted")).toContain("şifrelemesini kapatmasını");
    expect(ssoLoginErrorText("kurumsal_saml_metadata")).toContain("Entegrasyonlar > Kurumsal SSO");
    expect(ssoLoginErrorText("kurumsal_saml_signature")).toContain("Entegrasyonlar > Kurumsal SSO");
    expect(ssoLoginErrorText("kurumsal_claim_required")).toContain("özellik ya da grup");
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
