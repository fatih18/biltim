import { describe, expect, it } from "bun:test";
import { canAccessRoute } from "./index";
import { canSeeIntegrationsMenu } from "./menuAccess";

/*
 * Entegrasyonlar (Microsoft sign-in and mail credentials): Merkez Ekip (key user) and
 * the system account, like the server's `/secrets` routes. The menu and the route gate
 * must agree.
 */
const OTHERS = [["Super Admin"], ["Manager"], ["Field Manager"], ["Auditor"], []];
const MERKEZ = ["Content Manager Core Team"];

describe("entegrasyonlar route", () => {
  it("opens for the system account and the godmin, by flag or by role", () => {
    expect(canAccessRoute("/entegrasyonlar", [], true)).toBe(true);
    expect(canAccessRoute("/entegrasyonlar", ["godmin"], false)).toBe(true);
  });

  it("opens for Merkez Ekip, however the name is spelled", () => {
    expect(canAccessRoute("/entegrasyonlar", MERKEZ, false)).toBe(true);
    expect(canAccessRoute("/entegrasyonlar", ["  content manager core team "], false)).toBe(true);
    expect(canAccessRoute("/entegrasyonlar", ["content   manager core team"], false)).toBe(false);
  });

  it("stays closed to everyone else, Super Admin included", () => {
    for (const roles of OTHERS) {
      expect(canAccessRoute("/entegrasyonlar", roles, false)).toBe(false);
    }
  });
});

describe("entegrasyonlar menu", () => {
  it("key users: by flag, godmin role or Merkez Ekip", () => {
    expect(canSeeIntegrationsMenu([], true)).toBe(true);
    expect(canSeeIntegrationsMenu(["godmin"], false)).toBe(true);
    expect(canSeeIntegrationsMenu(MERKEZ, false)).toBe(true);
  });

  it("no other role sees it", () => {
    for (const roles of OTHERS) {
      expect(canSeeIntegrationsMenu(roles, false)).toBe(false);
    }
  });
});
