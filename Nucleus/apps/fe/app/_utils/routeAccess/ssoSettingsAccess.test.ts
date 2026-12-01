import { describe, expect, it } from "bun:test";
import { canAccessRoute } from "./index";
import { canSeeSsoSettingsMenu } from "./menuAccess";

/*
 * Giriş Ayarları (Microsoft sign-in credentials): the godmin only, like the
 * server's `/secrets` routes. The menu and the route gate must agree.
 */
const OTHERS = [["Super Admin"], ["Content Manager Core Team"], ["Manager"], ["Field Manager"], ["Auditor"], []];

describe("giriş ayarları route", () => {
  it("opens for the godmin, by flag or by role", () => {
    expect(canAccessRoute("/giris-ayarlari", [], true)).toBe(true);
    expect(canAccessRoute("/giris-ayarlari", ["godmin"], false)).toBe(true);
  });

  it("stays closed to everyone else, Super Admin included", () => {
    for (const roles of OTHERS) {
      expect(canAccessRoute("/giris-ayarlari", roles, false)).toBe(false);
    }
  });
});

describe("giriş ayarları menu", () => {
  it("the godmin only: by flag or by role", () => {
    expect(canSeeSsoSettingsMenu([], true)).toBe(true);
    expect(canSeeSsoSettingsMenu(["godmin"], false)).toBe(true);
  });

  it("no other role sees it", () => {
    for (const roles of OTHERS) {
      expect(canSeeSsoSettingsMenu(roles, false)).toBe(false);
    }
  });
});
