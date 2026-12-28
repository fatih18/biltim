import { describe, expect, test } from "bun:test";
import { KURUMSAL_DELETE_TEXT, KURUMSAL_FIELD_TEXT, missingLabel } from "./kurumsalFieldText";
import type { KurumsalTestView } from "./kurumsalResults";
import { type KurumsalView, readKurumsalView } from "./kurumsalSettings";
import { KURUMSAL_SWITCH_TEXT, activateText, kurumsalReadiness, kurumsalTestText } from "./kurumsalText";

function view(patch: Partial<KurumsalView>, active: Record<string, string | boolean | string[] | Record<string, string>> = {}): KurumsalView {
  const base = readKurumsalView({ data: { activeProfile: "preprod", profiles: [{ id: "preprod", ...active }] } });
  if (!base) throw new Error("base view unreadable");
  return { ...base, ...patch };
}

describe("invalid addresses", () => {
  test("are named in Turkish beside the missing ones", () => {
    const text = kurumsalReadiness(view({}, { missing: ["clientId"], invalid: ["issuer", "redirectUri"], ready: false }));
    expect(text.detail).toContain("Eksik: Client ID. Geçersiz adres: IdP adresi, Redirect URL.");
  });

  test("are still named when the environment is otherwise ready", () => {
    expect(kurumsalReadiness(view({}, { missing: [], invalid: ["tokenUrl"], ready: true })).detail).toContain("Geçersiz adres: Token adresi.");
  });
});

describe("kurumsalReadiness", () => {
  test("store unavailable: needs the system administrator", () => {
    const text = kurumsalReadiness(view({ storeAvailable: false }));
    expect(text.ready).toBe(false);
    expect(text.detail).toContain("sistem yöneticisinin");
  });
  test("environment in use incomplete: names it and lists what is missing", () => {
    const text = kurumsalReadiness(view({}, { missing: ["issuer", "samlIdpMetadata"], ready: false }));
    expect(text.headline).toContain("Preprod");
    expect(text.detail).toContain("Eksik: IdP adresi, IdP metadata.");
  });
  test("complete but switched off", () => {
    expect(kurumsalReadiness(view({ enabled: false }, { ready: true }))).toMatchObject({ ready: false, headline: "Preprod ortamı tamam, giriş kapalı" });
  });
  test("ready follows the chosen user type", () => {
    const internal = kurumsalReadiness(view({ enabled: true }, { ready: true }));
    expect(internal).toMatchObject({ ready: true, headline: "Kurumsal giriş açık (Preprod ortamı)" });
    expect(internal.detail).toContain("hesabı açılmış");
    expect(kurumsalReadiness(view({ enabled: true }, { ready: true, effective: { userType: "external" } })).detail).toContain("ilk girişte açılır");
  });
});

describe("kurumsalTestText", () => {
  const base: KurumsalTestView = {
    method: "oidc", ok: false, code: "", detail: "", mode: "discovery", issuer: "", authorizationEndpoint: "", tokenEndpoint: "", jwksUri: "", endSessionEndpoint: "", signingKeys: 0, entityId: "", ssoUrl: "", fingerprints: [], insecure: [],
  };
  test("oidc ok names the mode and the key count", () => {
    const auto = kurumsalTestText({ ...base, ok: true, signingKeys: 2 });
    expect(auto.detail).toContain("keşif belgesiyle");
    expect(auto.detail).toContain("2 imza anahtarı");
    expect(kurumsalTestText({ ...base, ok: true, mode: "manual", signingKeys: 1 }).detail).toContain("elle girilen");
  });
  test("every oidc failure code says what to do", () => {
    const expected: Record<string, string> = { discovery_unreachable: "443", discovery_invalid: "elle girin", jwks_unreachable: "443", jwks_invalid: "JWKS adresi alanına", "": "RS256" };
    for (const [code, word] of Object.entries(expected)) expect(kurumsalTestText({ ...base, code }).detail).toContain(word);
    expect(kurumsalTestText({ ...base, code: "discovery_unreachable", detail: "ECONNREFUSED" }).detail).toContain("Teknik ayrıntı: ECONNREFUSED");
  });
  test("saml: ok says the real check is a sign-in; failures point at the metadata", () => {
    expect(kurumsalTestText({ ...base, method: "saml", ok: true })).toMatchObject({ ok: true, headline: "IdP metadata'sı okundu" });
    expect(kurumsalTestText({ ...base, method: "saml", ok: true }).detail).toContain("giriş");
    expect(kurumsalTestText({ ...base, method: "saml", code: "saml_xml" }).detail).toContain("XML");
    expect(kurumsalTestText({ ...base, method: "saml", code: "other" }).detail).toContain("yeniden deneyin");
  });
});

describe("activateText", () => {
  test("with sign-in on it says sign-ins move at once; an incomplete target is called out", () => {
    const target = view({}, { ready: false }).profiles[2];
    if (!target) throw new Error("no profile");
    const text = activateText(target, true);
    expect(text.title).toContain("Canlı");
    expect(text.message).toContain("bu andan itibaren");
    expect(text.message).toContain("tamam değil");
  });
});

describe("static texts", () => {
  test("every text field has a delete text, a hint and a label", () => {
    expect(Object.keys(KURUMSAL_DELETE_TEXT).sort()).toEqual(Object.keys(KURUMSAL_FIELD_TEXT).sort());
    for (const text of Object.values(KURUMSAL_FIELD_TEXT)) expect(text.label.length * text.hint.length).toBeGreaterThan(0);
    expect(KURUMSAL_SWITCH_TEXT.enabled.label).toBe("Kurumsal girişi aç");
  });
  test("missing names map to Turkish labels, unknown ones stay as the server wrote them", () => {
    expect(missingLabel("clientSecret")).toBe("Client Secret");
    expect(missingLabel("samlIdpMetadata")).toBe("IdP metadata");
    expect(missingLabel("whatever")).toBe("whatever");
  });
});
