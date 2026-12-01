import { describe, expect, test } from "bun:test";
import {
  SSO_SCOPE,
  type Json,
  looksLikeGuid,
  missingSsoKeys,
  readSsoSlots,
  redirectUriProblem,
  suggestedRedirectUri,
} from "./ssoSlots";
import { readinessText } from "./ssoText";
import { readTestResult } from "./testResult";

const slot = (key: string, source: string, extra: { [key: string]: Json } = {}): Json => ({
  scope: SSO_SCOPE,
  key,
  source,
  secret: key !== "redirectUri",
  preview: source === "missing" ? "" : "••••3f9a",
  group: "oauth",
  ...extra,
});

const FULL: Json[] = [
  slot("clientId", "db", { version: 2, rotatedAt: "2026-12-01T10:00:00.000Z" }),
  slot("clientSecret", "db"),
  slot("tenantId", "env"),
  slot("redirectUri", "db", { value: "https://5s.example.com/auth/oauth/microsoft/callback" }),
  { scope: "email.azure", key: "connection_string", source: "missing" },
];

describe("readSsoSlots", () => {
  test("keeps the four Microsoft slots in screen order and drops the others", () => {
    const slots = readSsoSlots({ isSuccess: true, data: { slots: FULL } });
    expect(slots?.map((s) => s.key)).toEqual(["tenantId", "clientId", "clientSecret", "redirectUri"]);
    expect(slots?.[1]).toMatchObject({ source: "db", version: 2, preview: "••••3f9a", secret: true });
    expect(slots?.[3]).toMatchObject({ secret: false, value: "https://5s.example.com/auth/oauth/microsoft/callback" });
  });

  test("reads an unwrapped body too", () => {
    expect(readSsoSlots({ slots: FULL })?.length).toBe(4);
  });

  test("unreadable or incomplete answers are null, not an empty form", () => {
    expect(readSsoSlots(null)).toBeNull();
    expect(readSsoSlots({ data: { slots: FULL.slice(0, 2) } })).toBeNull();
    expect(readSsoSlots({ data: { slots: [slot("clientId", "weird")] } })).toBeNull();
  });

  test("missing keys drive the readiness line", () => {
    const slots = readSsoSlots({ data: { slots: [slot("clientId", "db"), slot("clientSecret", "missing"), slot("tenantId", "missing"), slot("redirectUri", "env")] } });
    const missing = slots ? missingSsoKeys(slots) : [];
    expect(missing).toEqual(["tenantId", "clientSecret"]);
    const text = readinessText(missing);
    expect(text.ready).toBe(false);
    expect(text.detail).toContain("Tenant ID");
    expect(readinessText([]).ready).toBe(true);
  });
});

describe("redirect URI", () => {
  test("the suggestion is this site's callback", () => {
    expect(suggestedRedirectUri("https://5s.example.com/")).toBe("https://5s.example.com/auth/oauth/microsoft/callback");
  });

  test("Entra takes http only for localhost", () => {
    expect(redirectUriProblem("http://172.26.16.27:3000/auth/oauth/microsoft/callback")).toBe("not_https");
    expect(redirectUriProblem("http://localhost:3000/auth/oauth/microsoft/callback")).toBeNull();
    expect(redirectUriProblem("https://5s.example.com/auth/oauth/microsoft/callback")).toBeNull();
  });

  test("a wrong path or a non-address is caught", () => {
    expect(redirectUriProblem("https://5s.example.com/login")).toBe("wrong_path");
    expect(redirectUriProblem("5s.example.com")).toBe("invalid");
  });

  test("GUID check", () => {
    expect(looksLikeGuid("72f988bf-86f1-41af-91ab-2d7cd011db47")).toBe(true);
    expect(looksLikeGuid("not-a-guid")).toBe(false);
  });
});

describe("readTestResult", () => {
  test("Microsoft's verdict is the body's, not the HTTP status", () => {
    expect(readTestResult({ isSuccess: false, message: "x", data: { result: { ok: false, message: "AADSTS7000215: Invalid client secret" } } })).toEqual({
      ok: false,
      detail: "AADSTS7000215: Invalid client secret",
    });
    expect(readTestResult({ isSuccess: true, message: "ok", data: { result: { ok: true, message: "Accepted" } } })?.ok).toBe(true);
    // As the screen receives it: UseNucleusApi has already unwrapped { success, data }.
    expect(readTestResult({ result: { ok: false, status: 400, message: "AADSTS90002: Tenant not found" } })).toEqual({ ok: false, detail: "AADSTS90002: Tenant not found" });
    expect(readTestResult(null)).toBeNull();
  });
});
