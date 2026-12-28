import { describe, expect, it } from "bun:test";
import {
  ADMIN_ROLES,
  CENTRAL_ROLES,
  canAccessRoute,
  hasPrivilege,
  isContentManagerCoreTeam,
  isKeyUser,
  normalizeRoleName,
  requirementFor,
} from "./index";

const BASIC = ["basic"];
const AUDITOR = ["Denetçi"];
const SUPER = ["Super Admin"];
const CONTENT_CORE = ["Content Manager Core Team"];
const MANAGER = ["manager"];

describe("normalizeRoleName", () => {
  it("trims and lower-cases like the server, and never collapses inner spaces", () => {
    expect(normalizeRoleName("  Super Admin ")).toBe("super admin");
    expect(normalizeRoleName("Super   Admin")).toBe("super   admin");
    expect(normalizeRoleName("")).toBe("");
  });
});

describe("isContentManagerCoreTeam", () => {
  it("is the exact normalised name, case and padding aside", () => {
    expect(isContentManagerCoreTeam(["Content Manager Core Team"])).toBe(true);
    expect(isContentManagerCoreTeam(["  CONTENT MANAGER CORE TEAM "])).toBe(true);
  });

  it("is never a substring match", () => {
    for (const name of [
      "content manager core team lead",
      "senior content manager core team",
      "content manager",
      "core team",
      "content  manager core team",
      "content manager x core team",
    ]) {
      expect(isContentManagerCoreTeam([name])).toBe(false);
    }
    expect(isContentManagerCoreTeam([])).toBe(false);
  });

  it("does not open key-user screens or the findings register for a look-alike role", () => {
    expect(isKeyUser(["content manager core team lead"])).toBe(false);
    expect(canAccessRoute("/users", ["content manager core team lead"])).toBe(false);
    expect(canAccessRoute("/bulgular", ["auditor", "core team content manager"])).toBe(false);
    expect(canAccessRoute("/bulgular", ["auditor", "Content Manager Core Team"])).toBe(true);
  });
});

describe("who may open the developer tooling", () => {
  // /generic-api calls arbitrary endpoints; /drizzle-tables draws the schema.
  it.each(["/generic-api", "/drizzle-tables", "/logs"])("%s is closed to a basic account", (p) => {
    expect(canAccessRoute(p, BASIC)).toBe(false);
    expect(canAccessRoute(p, AUDITOR)).toBe(false);
    expect(canAccessRoute(p, MANAGER)).toBe(false);
  });

  it("opens them to a super admin", () => {
    expect(canAccessRoute("/generic-api", SUPER)).toBe(true);
    expect(canAccessRoute("/drizzle-tables", SUPER)).toBe(true);
  });

  it("opens them to Merkez Ekip, the key user role", () => {
    for (const p of ["/generic-api", "/drizzle-tables", "/logs", "/sistem-durumu", "/claims", "/verifications"]) {
      expect(canAccessRoute(p, CONTENT_CORE)).toBe(true);
    }
  });

  it("opens the authorization screens to Super Admin and key users only", () => {
    expect(canAccessRoute("/claims", SUPER)).toBe(true);
    expect(canAccessRoute("/verifications", ["godmin"])).toBe(true);
    expect(canAccessRoute("/claims", MANAGER)).toBe(false);
    expect(canAccessRoute("/verifications", AUDITOR)).toBe(false);
  });

  it("covers nested paths, not just the exact one", () => {
    expect(canAccessRoute("/drizzle-tables/users", BASIC)).toBe(false);
  });

  it("does not catch a different route that merely starts with the same letters", () => {
    // /logs must not gate /logistics.
    expect(requirementFor("/logistics")).toBeUndefined();
    expect(canAccessRoute("/logistics", BASIC)).toBe(true);
  });
});

describe("the rules the header already applied, now enforced", () => {
  it("mirrors canSeeUsersPage", () => {
    expect(canAccessRoute("/users", SUPER)).toBe(true);
    expect(canAccessRoute("/users", CONTENT_CORE)).toBe(true);
    expect(canAccessRoute("/kullanicilar", MANAGER)).toBe(false);
    expect(canAccessRoute("/users", AUDITOR)).toBe(false);
  });

  it("mirrors canSeeMasterMenus", () => {
    expect(canAccessRoute("/ana-veri-yonetimi", MANAGER)).toBe(true);
    expect(canAccessRoute("/iyilestirici-faaliyetler", CONTENT_CORE)).toBe(true);
    expect(canAccessRoute("/ana-veri-yonetimi", AUDITOR)).toBe(false);
  });
});

describe("the gate restricts and does not become a second allow-list", () => {
  it("leaves ordinary screens open to any signed-in user", () => {
    for (const p of ["/", "/denetim", "/profile"]) {
      expect(canAccessRoute(p, BASIC)).toBe(true);
      expect(canAccessRoute(p, AUDITOR)).toBe(true);
    }
  });

  it("refuses a covered route when the roles are not known yet", () => {
    // An empty role list is "we do not know", and the safe answer to that on an
    // administrator's screen is no.
    expect(canAccessRoute("/generic-api", [])).toBe(false);
    expect(canAccessRoute("/bulgular", [])).toBe(true);
  });
});

describe("the root account is never locked out of the tools for fixing things", () => {
  // Shipped wrong the first time: the rule looked for the role name "super
  // admin", and a godmin — whose role is named godmin, and who the backend lets
  // past every claim check — was sent back to the home page from /generic-api.
  it("lets the godmin ROLE through", () => {
    expect(canAccessRoute("/generic-api", ["godmin"])).toBe(true);
    expect(canAccessRoute("/drizzle-tables", ["godmin"])).toBe(true);
    expect(canAccessRoute("/users", ["godmin"])).toBe(true);
  });

  it("lets the god FLAG through whatever the role is called", () => {
    expect(canAccessRoute("/generic-api", ["basic"], true)).toBe(true);
    expect(canAccessRoute("/claims", [], true)).toBe(true);
  });

  it("still refuses the same paths without it", () => {
    expect(canAccessRoute("/generic-api", ["basic"], false)).toBe(false);
    expect(canAccessRoute("/generic-api", ["auditor"])).toBe(false);
  });
});

describe("the findings register, which the header used to guard separately", () => {
  // The header had its own route guard for this, disagreeing with the gate. The
  // rule itself is the product's: an account whose only role is auditor reads
  // findings through the audit, not the register.
  it("is closed to an auditor with no other role", () => {
    expect(canAccessRoute("/bulgular", AUDITOR)).toBe(false);
    expect(canAccessRoute("/bulgular", ["denetçi"])).toBe(false);
  });

  it("opens for an auditor who also carries a privileged role", () => {
    expect(canAccessRoute("/bulgular", ["Denetçi", "Manager"])).toBe(true);
    expect(canAccessRoute("/bulgular", ["Denetçi", "Field Manager"])).toBe(true);
    expect(canAccessRoute("/bulgular", ["Denetçi", "Super Admin"])).toBe(true);
  });

  it("opens for godmin, which the header's version had never heard of", () => {
    expect(canAccessRoute("/bulgular", ["godmin"])).toBe(true);
    expect(canAccessRoute("/bulgular", ["Denetçi"], true)).toBe(true);
  });

  it("opens for anyone who is not an auditor at all", () => {
    expect(canAccessRoute("/bulgular", BASIC)).toBe(true);
  });
});

describe("hasPrivilege", () => {
  it("always admits Merkez Ekip, the key user role, whatever the list says", () => {
    expect(hasPrivilege(CONTENT_CORE, ["manager"])).toBe(true);
    expect(hasPrivilege(["  Content Manager Core Team "], [])).toBe(true);
    expect(hasPrivilege(["Content   Manager Core Team"], [])).toBe(false);
  });

  it("does not admit Super Admin by that route", () => {
    expect(hasPrivilege(SUPER, ["manager"])).toBe(false);
  });

  it("admits a role that is on the list", () => {
    expect(hasPrivilege(["Manager"], ["super admin", "manager"])).toBe(true);
  });

  it("refuses one that is not", () => {
    expect(hasPrivilege(["Denetçi"], ["super admin", "manager"])).toBe(false);
  });

  it("always admits the root account, however the list was written", () => {
    // The reason this helper exists: four lists in this app named roles and
    // none of them thought of godmin, so the root account could not close a
    // finding, delete one, or see the report summary.
    expect(hasPrivilege(["godmin"], ["manager"])).toBe(true);
    expect(hasPrivilege(["basic"], ["manager"], true)).toBe(true);
    expect(hasPrivilege([], ["manager"], true)).toBe(true);
  });

  it("compares trimmed and lower-cased, because role names arrive with any case and padding", () => {
    expect(hasPrivilege(["  Super Admin "], ["super admin"])).toBe(true);
    expect(hasPrivilege(["Super   Admin"], ["super admin"])).toBe(false);
  });

  it("is not fooled by an empty list on either side", () => {
    expect(hasPrivilege([], ["manager"])).toBe(false);
    expect(hasPrivilege(["manager"], [])).toBe(false);
  });
});

describe("who plans audits and who approves them", () => {
  // Customer notes rows 12, 17, 29: approving, reopening, re-dating and
  // correcting a carried-out audit is Merkez Ekip's, Super Admin's and
  // godmin's. The plant manager still plans and sees every audit.
  it("keeps the manager among those who plan", () => {
    expect(hasPrivilege(MANAGER, CENTRAL_ROLES)).toBe(true);
    expect(hasPrivilege(CONTENT_CORE, CENTRAL_ROLES)).toBe(true);
  });

  it("does not let a manager approve or correct a carried-out audit", () => {
    expect(hasPrivilege(MANAGER, ADMIN_ROLES)).toBe(false);
    expect(hasPrivilege(["Manager", "Denetçi"], ADMIN_ROLES)).toBe(false);
    expect(hasPrivilege(["Field Manager"], ADMIN_ROLES)).toBe(false);
  });

  it("lets Merkez Ekip, Super Admin and godmin do it", () => {
    expect(hasPrivilege(CONTENT_CORE, ADMIN_ROLES)).toBe(true);
    expect(hasPrivilege(SUPER, ADMIN_ROLES)).toBe(true);
    expect(hasPrivilege(["godmin"], ADMIN_ROLES)).toBe(true);
    expect(hasPrivilege(["basic"], ADMIN_ROLES, true)).toBe(true);
  });
});

describe("sistem durumu", () => {
  // The operations screen shows security anomalies, failed logins and live
  // session counts. It belongs with the other system tooling, not with the
  // audit screens a plant auditor uses.
  it("is reachable by the root account", () => {
    expect(canAccessRoute("/sistem-durumu", [], true)).toBe(true);
  });

  it("is closed to an auditor", () => {
    expect(canAccessRoute("/sistem-durumu", ["auditor"], false)).toBe(false);
  });

  it("is closed to a manager", () => {
    expect(canAccessRoute("/sistem-durumu", ["manager"], false)).toBe(false);
  });

  it("opens to Super Admin, who may not open the change log", () => {
    expect(canAccessRoute("/sistem-durumu", ["super admin"], false)).toBe(true);
    expect(canAccessRoute("/logs", ["super admin"], false)).toBe(false);
  });

  it("is guarded by the same rule as the other system screens", () => {
    for (const roles of [["auditor"], ["manager"], []]) {
      expect(canAccessRoute("/sistem-durumu", roles, false)).toBe(
        canAccessRoute("/logs", roles, false),
      );
    }
  });
});
