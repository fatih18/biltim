import { describe, expect, test } from "bun:test";
import { addressOfRedirectUri, handoffMessage, handoffPlan, mailtoHref, normalizeAddress } from "./ssoHandoff";
import { storedRedirectText } from "./ssoHandoffText";

describe("site address", () => {
  test("keeps scheme, host and port; a bare name is read as https", () => {
    expect(normalizeAddress("http://172.26.16.27:3000/denetim?x=1")).toBe("http://172.26.16.27:3000");
    expect(normalizeAddress(" 5s.firma.com.tr ")).toBe("https://5s.firma.com.tr");
    expect(normalizeAddress("172.26.16.27:3000")).toBe("http://172.26.16.27:3000");
    expect(handoffPlan("172.26.16.27").verdict).toBe("http_ip");
    expect(normalizeAddress("ftp://x")).toBeNull();
    expect(normalizeAddress("")).toBeNull();
  });

  test("https is ready: the redirect URI is that site's callback", () => {
    expect(handoffPlan("https://5s.firma.com.tr")).toEqual({
      verdict: "ok",
      origin: "https://5s.firma.com.tr",
      httpsOrigin: "https://5s.firma.com.tr",
      redirectUri: "https://5s.firma.com.tr/auth/oauth/microsoft/callback",
      savable: true,
    });
  });

  test("today's jump-server address (plain http on an IP) asks for a name first and saves nothing", () => {
    const plan = handoffPlan("http://172.26.16.27:3000");
    expect(plan.verdict).toBe("http_ip");
    expect(plan.savable).toBe(false);
    expect(plan.redirectUri).toBe("https://<alan-adi>/auth/oauth/microsoft/callback");
  });

  test("plain http on a name: the same name over https, without the http port", () => {
    const plan = handoffPlan("http://5s.firma.local:3000");
    expect(plan.verdict).toBe("http_name");
    expect(plan.redirectUri).toBe("https://5s.firma.local/auth/oauth/microsoft/callback");
    expect(plan.savable).toBe(true);
  });

  test("localhost is accepted by Microsoft but flagged; nonsense is invalid", () => {
    expect(handoffPlan("http://localhost:3000").verdict).toBe("loopback");
    expect(handoffPlan("http://").verdict).toBe("invalid");
  });

  test("the screen reopens on the address the stored redirect URI belongs to", () => {
    expect(addressOfRedirectUri("https://5s.firma.com.tr/auth/oauth/microsoft/callback")).toBe("https://5s.firma.com.tr");
    expect(addressOfRedirectUri("AZURE_AD_REDIRECT_URI")).toBe("");
  });
});

describe("message for the identity team", () => {
  test("lists the Entra settings, the redirect URI and the three values to send back", () => {
    const { subject, body } = handoffMessage(handoffPlan("https://5s.firma.com.tr"));
    expect(subject).toContain("Entra ID");
    expect(body).toContain("Single tenant");
    expect(body).toContain('platform "Web"');
    expect(body).toContain("https://5s.firma.com.tr/auth/oauth/microsoft/callback");
    expect(body).toContain("User.Read");
    for (const value of ["Directory (tenant) ID", "Application (client) ID", "Client secret Value"]) expect(body).toContain(value);
    expect(body).not.toContain("yönetici onayı gerekmez");
    expect(body).toContain("Grant admin consent for");
    expect(body).toContain("Need admin approval");
    expect(body).not.toContain("godmin");
    expect(body).not.toContain("/entegrasyonlar");
    expect(body).toContain("sistem yöneticisine");
    expect(body).toContain("güvenli bir kanaldan");
    expect(body).not.toContain("Ön koşul");
  });

  test("on a plain-http IP it asks for a name and a certificate first", () => {
    const { body } = handoffMessage(handoffPlan("http://172.26.16.27:3000"));
    expect(body).toContain("0. Ön koşul");
    expect(body).toContain("443 -> http://172.26.16.27:3000");
    expect(body).toContain("<alan-adi>");
  });

  test("the mail draft link carries the whole text, encoded", () => {
    const href = mailtoHref({ subject: "a b", body: "x&y\nz" });
    expect(href).toBe("mailto:?subject=a%20b&body=x%26y%0Az");
  });

  test("says how the stored redirect URI compares", () => {
    expect(storedRedirectText("", "u", true)).toBe("Henüz kaydedilmedi.");
    expect(storedRedirectText("u", "u", true)).toContain("aynı");
    expect(storedRedirectText("v", "u", true)).toContain("farklı: v");
    expect(storedRedirectText("", "u", false)).toContain("Alan adı");
  });
});
