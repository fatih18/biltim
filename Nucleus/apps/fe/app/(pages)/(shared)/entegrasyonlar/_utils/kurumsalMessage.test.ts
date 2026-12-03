import { describe, expect, test } from "bun:test";
import { kurumsalPlan } from "./kurumsalHandoff";
import { kurumsalMessage } from "./kurumsalMessage";
import { type KurumsalProfileView, readKurumsalView } from "./kurumsalSettings";

function profile(id: "test" | "preprod" | "prod", effective: Record<string, string | boolean | string[]>, method: "oidc" | "saml"): KurumsalProfileView {
  const view = readKurumsalView({ data: { profiles: [{ id, method, effective }] } });
  const found = view?.profiles.find((p) => p.id === id);
  if (!found) throw new Error("profile unreadable");
  return found;
}

const https = kurumsalPlan("https://5s.firma.com.tr");
const http = kurumsalPlan("http://172.26.16.27:3000");
const SCREEN = "portal.screen.local";

describe("oidc message", () => {
  const internal = kurumsalMessage(https, profile("test", {}, "oidc"), "");
  test("answers the form: method, flow, environment, user type, scopes, claims, logout, RS256, what to send back", () => {
    for (const word of ["OIDC", "PKCE", "Ortam: Test", "Internal", "openid profile email", "sub, email, email_verified", "id_token_hint", "RS256", "443", "Client Secret", "IdP temel adresi"]) {
      expect(internal.body).toContain(word);
    }
    expect(internal.subject).toBe("5S Denetim Sistemi - SSO (OIDC) entegrasyon bilgileri (Test)");
  });
  test("carries the Redirect URL exactly once and never the screen's own address", () => {
    expect(internal.body.split("https://5s.firma.com.tr/auth/kurumsal/callback").length - 1).toBe(1);
    expect(internal.body.split("5s.firma.com.tr").length - 1).toBe(1);
    expect(internal.body).not.toContain(SCREEN);
    expect(kurumsalMessage(http, profile("test", {}, "oidc"), "").body.split("172.26.16.27").length - 1).toBe(1);
  });
  test("the identity-number sentence is always there", () => {
    expect(internal.body).toContain("turkishCitizenshipNumber");
    expect(internal.body).toContain("hiçbir zaman okumaz ve saklamaz");
  });
  test("external with a role and a mapping", () => {
    const text = kurumsalMessage(
      https,
      profile("prod", { userType: "external", defaultRole: "Auditor", matchClaim: "upn", matchDomain: "kurum.com.tr", nameClaim: "name", requiredClaims: "groups=5s" }, "oidc"),
      "Denetçi",
    );
    expect(text.subject).toContain("(Canlı)");
    for (const word of ["External", "rol: Denetçi", "\"upn\"", "@kurum.com.tr", "sub, upn, name, groups", "groups=5s"]) expect(text.body).toContain(word);
    expect(text.body).not.toContain("kimse otomatik oluşturulmaz");
  });
  test("the http line only appears for an http plan", () => {
    expect(kurumsalMessage(http, profile("test", {}, "oidc"), "").body).toContain("düz http");
    expect(internal.body).not.toContain("düz http");
  });
});

describe("saml message", () => {
  const saml = kurumsalMessage(https, profile("preprod", { samlEntityId: "https://5s.firma.com.tr/saml" }, "saml"), "");
  test("answers the form: SAML 2.0, bindings, entity, ACS, NameID, signing, no encryption, no signed request", () => {
    for (const word of ["SAML 2.0", "SP-initiated", "HTTP-Redirect", "HTTP-POST", "Entity ID: https://5s.firma.com.tr/saml", "emailAddress", "RSA-SHA256", "şifrelemesi kapalı", "Client signature required", "Ortam: Preprod"]) {
      expect(saml.body).toContain(word);
    }
    expect(saml.subject).toContain("(SAML)");
  });
  test("ACS URL and the SP metadata file are named; what to send back is the IdP metadata", () => {
    expect(saml.body).toContain("https://5s.firma.com.tr/auth/kurumsal/saml/acs");
    expect(saml.body).toContain("biltim-5s-sp-metadata-preprod.xml");
    expect(saml.body).toContain("IdP metadata XML");
    expect(saml.body).not.toContain("Client Secret");
    expect(saml.body).not.toContain(SCREEN);
  });
  test("names no internal screen and carries no secret", () => {
    expect(saml.body).not.toContain("/entegrasyonlar");
    expect(saml.body).not.toContain("godmin");
  });
});
