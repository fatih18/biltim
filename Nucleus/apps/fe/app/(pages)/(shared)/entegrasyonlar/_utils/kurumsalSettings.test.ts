import { describe, expect, test } from "bun:test";
import { PROFILE_KEYS, KURUMSAL_SCOPE, fieldOf, profileOf, readKurumsalView, slotOf } from "./kurumsalSettings";

const test_profile = {
  id: "test",
  scope: "biltim.kurumsalSso.test",
  method: "saml",
  ready: false,
  missing: ["samlIdpMetadata", "clientSecret"],
  fields: [
    { key: "issuer", set: true, secret: false, value: "https://sso.kurum.com.tr/idp", preview: "", version: 2, rotatedAt: "2026-12-01T10:00:00Z" },
    { key: "clientSecret", set: true, secret: true, value: "", preview: "••••3f9a", version: 1, rotatedAt: "2026-12-01T10:00:00Z" },
    { key: "unknownKey", set: true, secret: false, value: "x", preview: "", version: 1, rotatedAt: "" },
  ],
  effective: { scopes: "openid profile email", userType: "external", defaultRole: "Auditor", matchClaim: "NameID", requiredClaims: ["groups=a", "dept=b"], requireVerifiedEmail: false },
  insecure: ["issuer", 4],
  saml: { spMetadataXml: "<EntityDescriptor/>", idp: { ok: true, code: "ok", entityId: "idp-1", ssoUrl: "https://sso/saml", fingerprints: ["AA:BB"] } },
};

const data = {
  enabled: true,
  activeProfile: "preprod",
  ready: false,
  storeAvailable: true,
  globalScope: "biltim.kurumsalSso",
  paths: { callback: "/auth/kurumsal/callback", acs: "/auth/kurumsal/saml/acs" },
  defaultRoles: ["Auditor", "Field Manager"],
  profiles: [test_profile],
};

describe("readKurumsalView", () => {
  const view = readKurumsalView({ success: true, data });

  test("always three profiles in order, a missing one reads as an empty oidc profile", () => {
    expect(view?.profiles.map((p) => p.id)).toEqual(["test", "preprod", "prod"]);
    expect(view?.profiles[2]).toMatchObject({ method: "oidc", ready: false, missing: [], scope: `${KURUMSAL_SCOPE}.prod` });
    expect(view?.activeProfile).toBe("preprod");
    expect(view?.defaultRoles).toEqual(["Auditor", "Field Manager"]);
  });

  test("a profile: fields in order, unknown keys dropped, strings kept, effective narrowed", () => {
    const profile = view?.profiles[0];
    expect(profile?.fields.map((f) => f.key)).toEqual([...PROFILE_KEYS]);
    expect(profile?.method).toBe("saml");
    expect(profile?.missing).toEqual(["samlIdpMetadata", "clientSecret"]);
    expect(profile?.insecure).toEqual(["issuer"]);
    expect(profile?.effective).toMatchObject({ userType: "external", defaultRole: "Auditor", requiredClaims: "groups=a\ndept=b", requireVerifiedEmail: false });
    expect(profile?.saml.idp).toEqual({ ok: true, code: "ok", entityId: "idp-1", ssoUrl: "https://sso/saml", fingerprints: ["AA:BB"] });
    expect(profile?.saml.spMetadataXml).toBe("<EntityDescriptor/>");
  });

  test("wrapped bodies and the bare data object read the same", () => {
    expect(readKurumsalView({ data: { success: true, data } })).toEqual(view);
    expect(readKurumsalView(data)).toEqual(view);
  });

  test("garbage and an older body (one profile-less field list) read as null", () => {
    expect(readKurumsalView(null)).toBeNull();
    expect(readKurumsalView("x")).toBeNull();
    expect(readKurumsalView({ success: false, message: "Not Found" })).toBeNull();
    expect(readKurumsalView({ data: { fields: [{ key: "issuer" }], enabled: true } })).toBeNull();
    expect(readKurumsalView({ data: { profiles: "no" } })).toBeNull();
  });

  test("defaults: internal, oidc, test, default paths", () => {
    const bare = readKurumsalView({ data: { profiles: [] } });
    expect(bare?.activeProfile).toBe("test");
    expect(bare?.paths.acs).toBe("/auth/kurumsal/saml/acs");
    expect(bare?.profiles[1]?.effective.userType).toBe("internal");
  });
});

describe("profileOf, fieldOf, slotOf", () => {
  const view = readKurumsalView({ data });
  test("the picked tab wins, else the environment in use", () => {
    expect(view && profileOf(view, null).id).toBe("preprod");
    expect(view && profileOf(view, "prod").id).toBe("prod");
  });
  test("a missing field reads as unset; the secret stays a secret", () => {
    const profile = view && profileOf(view, "test");
    expect(profile && fieldOf(profile, "tokenUrl")).toMatchObject({ set: false, secret: false });
    expect(profile && fieldOf(profile, "clientSecret").secret).toBe(true);
  });
  test("a slot carries the environment's scope", () => {
    const profile = view && profileOf(view, "test");
    expect(profile && slotOf(profile, fieldOf(profile, "clientSecret"))).toMatchObject({ scope: "biltim.kurumsalSso.test", key: "clientSecret", source: "db", preview: "••••3f9a" });
    expect(profile && slotOf(profile, fieldOf(profile, "scopes")).source).toBe("missing");
  });
});
