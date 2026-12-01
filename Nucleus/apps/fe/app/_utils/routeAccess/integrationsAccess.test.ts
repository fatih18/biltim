import { describe, expect, it } from "bun:test";
import { canAccessRoute } from "./index";
import { canSeeIntegrationsMenu } from "./menuAccess";

/*
 * Entegrasyonlar (Microsoft sign-in and mail credentials): the godmin only, like the
 * server's `/secrets` routes. The menu and the route gate must agree.
 */
const OTHERS = [["Super Admin"], ["Content Manager Core Team"], ["Manager"], ["Field Manager"], ["Auditor"], []];

describe("entegrasyonlar route", () => {
  it("opens for the godmin, by flag or by role", () => {
    expect(canAccessRoute("/entegrasyonlar", [], true)).toBe(true);
    expect(canAccessRoute("/entegrasyonlar", ["godmin"], false)).toBe(true);
  });

  it("stays closed to everyone else, Super Admin included", () => {
    for (const roles of OTHERS) {
      expect(canAccessRoute("/entegrasyonlar", roles, false)).toBe(false);
    }
  });
});

describe("entegrasyonlar menu", () => {
  it("the godmin only: by flag or by role", () => {
    expect(canSeeIntegrationsMenu([], true)).toBe(true);
    expect(canSeeIntegrationsMenu(["godmin"], false)).toBe(true);
  });

  it("no other role sees it", () => {
    for (const roles of OTHERS) {
      expect(canSeeIntegrationsMenu(roles, false)).toBe(false);
    }
  });
});
