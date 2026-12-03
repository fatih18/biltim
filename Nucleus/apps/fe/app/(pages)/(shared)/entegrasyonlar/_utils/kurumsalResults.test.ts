import { describe, expect, test } from "bun:test";
import { readIdpMetadata, readKurumsalTest } from "./kurumsalResults";

describe("readKurumsalTest", () => {
  test("oidc ok", () => {
    const result = readKurumsalTest({
      data: { ok: true, method: "oidc", mode: "manual", jwksUri: "j", signingKeys: 3, insecure: ["issuer", "jwks"] },
    });
    expect(result).toMatchObject({ method: "oidc", ok: true, mode: "manual", signingKeys: 3, jwksUri: "j", insecure: ["issuer", "jwks"] });
  });
  test("saml, wrapped twice", () => {
    const result = readKurumsalTest({ data: { success: true, data: { method: "saml", ok: true, entityId: "e", ssoUrl: "u", fingerprints: ["AA"] } } });
    expect(result).toMatchObject({ method: "saml", ok: true, entityId: "e", ssoUrl: "u", fingerprints: ["AA"], insecure: [] });
  });
  test("an older body without method reads as oidc; garbage is null", () => {
    expect(readKurumsalTest({ data: { ok: false, code: "discovery_unreachable", detail: " x " } })).toMatchObject({ method: "oidc", detail: "x" });
    expect(readKurumsalTest({ data: {} })).toBeNull();
    expect(readKurumsalTest(5)).toBeNull();
  });
});

describe("readIdpMetadata", () => {
  test("ok carries the xml and what was found", () => {
    expect(readIdpMetadata({ data: { ok: true, code: "ok", xml: "<x/>", entityId: "e", ssoUrl: "u", fingerprints: ["A"] } })).toMatchObject({ ok: true, code: "ok", xml: "<x/>", fingerprints: ["A"] });
  });
  test("an unknown code reads as unknown", () => {
    expect(readIdpMetadata({ data: { ok: false, code: "weird" } })?.code).toBe("unknown");
    expect(readIdpMetadata({ data: { ok: false, code: "too_large" } })?.code).toBe("too_large");
  });
  test("garbage is null", () => {
    expect(readIdpMetadata(null)).toBeNull();
    expect(readIdpMetadata({ data: { code: "ok" } })).toBeNull();
  });
});
