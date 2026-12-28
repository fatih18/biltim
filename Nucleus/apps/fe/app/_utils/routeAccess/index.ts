/**
 * Who is allowed on which screen (§6.10).
 *
 * The header already hid some menu entries by role, but hiding a link is not
 * access control: typing the address still opened the page. Nothing stopped a
 * `basic` account from reaching /generic-api, which calls arbitrary endpoints,
 * or /drizzle-tables, which draws the database schema. The backend still
 * refuses the data — every request is checked there — so what a visitor got was
 * an administrator's console full of failed requests. It should not render at
 * all.
 *
 * The rules live here, once, because the menu and the gate agreeing is the
 * whole point: two gates that disagree is a bug, not redundancy.
 */

/** Role names arrive with inconsistent case and padding; compare them trimmed and lower-cased, exactly as the server does (lower(trim(name))). */
export function normalizeRoleName(value: string): string {
  return (value ?? "").trim().toLowerCase();
}

/**
 * Merkez Ekip (Content Manager Core Team) is the key user role: it has every
 * permission the godmin has, and the server treats such a caller as isGod. The
 * system account (the `is_god` flag on its own row) sits beside it. A gate in
 * front of the screens that did NOT admit them would lock out the accounts that
 * exist to fix things — which is what happened the first time this shipped: a
 * godmin asking for /generic-api was sent back to the home page.
 */
/**
 * Whether these roles carry a privilege, where the key users (godmin, Merkez
 * Ekip) and the system account always do.
 *
 * Four separate lists in this app named the roles allowed to do something —
 * close a finding, delete one, see the report summary, open a screen — and none
 * of them mentioned godmin. Each was written by someone thinking about the
 * roles they knew, and each quietly excluded the one account that exists to sit
 * above roles. Going through here means the next list cannot repeat it.
 */
export function hasPrivilege(
  roleNames: readonly string[],
  allowed: readonly string[],
  isGod = false,
): boolean {
  if (isGod) return true;
  const mine = roleNames.map(normalizeRoleName).filter(Boolean);
  if (mine.includes("godmin") || isContentManagerCoreTeam(mine)) return true;
  const wanted = allowed.map(normalizeRoleName);
  return mine.some((n) => wanted.includes(n));
}

/**
 * Merkez Ekip and above, plus the plant manager: the people who plan audits and
 * see every one. Approving, reopening, re-dating or correcting an audit that
 * was already carried out is narrower — that is ADMIN_ROLES.
 * The server's `isCentral` (be-nucleus/src/guards/caller.ts) uses this list.
 */
export const CENTRAL_ROLES = ["content manager core team", "super admin", "manager"] as const;

/**
 * Who may manage accounts, remove evidence from a closed finding or reopen it,
 * and approve, reopen, re-date or correct a carried-out audit (customer notes
 * rows 12, 17, 29) — not a plant manager. godmin comes in through
 * `hasPrivilege`'s flag. The server's `isAdmin` uses this list.
 */
export const ADMIN_ROLES = ["content manager core team", "super admin"] as const;

export const isSuperAdmin = (roles: string[]) =>
  roles.includes("super admin") || roles.includes("godmin");

/** Exactly the server's comparison (`lower(trim(name)) = 'content manager core team'`); never a substring. */
export const isContentManagerCoreTeam = (roles: readonly string[]) =>
  roles.some((n) => normalizeRoleName(n) === "content manager core team");

/** Key user: the godmin role or Merkez Ekip. Same power as the system account, minus its protection. */
export const isKeyUser = (roles: string[]) =>
  roles.includes("godmin") || isContentManagerCoreTeam(roles);

const startsWithAny = (path: string, prefixes: string[]) =>
  prefixes.some((p) => path === p || path.startsWith(`${p}/`));

export interface RouteRequirement {
  /** For diagnostics and tests. */
  id: string;
  match: (path: string) => boolean;
  allows: (roles: string[]) => boolean;
}

export const ROUTE_REQUIREMENTS: RouteRequirement[] = [
  {
    /*
     * Developer tooling. /generic-api will call any endpoint the signed-in
     * caller can reach, and /drizzle-tables renders the schema. Neither is a
     * screen a plant auditor has any use for. Super Admin and the key users
     * (Merkez Ekip, godmin) open them.
     */
    id: "developer-tools",
    match: (p) =>
      startsWithAny(p, ["/generic-api", "/drizzle-tables", "/sistem-durumu"]),
    allows: (roles) => isSuperAdmin(roles) || isKeyUser(roles),
  },
  {
    /*
     * "Denetim Kayıtları". nucleus keeps no claim for `audit_logs`, so its
     * server answers only the godmin role: the key users, not Super Admin.
     */
    id: "change-log",
    match: (p) => startsWithAny(p, ["/logs"]),
    allows: isKeyUser,
  },
  {
    /*
     * Microsoft sign-in and mail credentials: Merkez Ekip and the system account,
     * like the server's own `/secrets` routes. Mirrors the header's
     * `canSeeIntegrationsMenu`; the god flag passes in `canAccessRoute` before
     * this is asked. Super Admin stays out.
     */
    id: "integrations",
    match: (p) => startsWithAny(p, ["/entegrasyonlar"]),
    allows: isKeyUser,
  },
  {
    /** Roles, claims and verification flows change what everyone else may do. */
    id: "authorization-admin",
    match: (p) => startsWithAny(p, ["/claims", "/verifications"]),
    allows: (roles) => isSuperAdmin(roles) || isKeyUser(roles),
  },
  {
    /** Mirrors the header's own `canSeeUsersPage`. */
    id: "users",
    match: (p) => startsWithAny(p, ["/users", "/kullanicilar"]),
    allows: (roles) => isSuperAdmin(roles) || isContentManagerCoreTeam(roles),
  },
  {
    /*
     * An account whose ONLY role is auditor does not open the findings
     * register — it is the list of what their own audits produced, and the
     * product decided they see it through the audit instead. Anyone with
     * another privileged role keeps it.
     */
    id: "findings",
    match: (p) => startsWithAny(p, ["/bulgular"]),
    allows: (roles) => {
      const isAuditor = roles.some((n) => n === "auditor" || n === "denetçi");
      if (!isAuditor) return true;
      return roles.some(
        (n) =>
          n === "super admin" ||
          n === "godmin" ||
          n === "manager" ||
          n === "field manager" ||
          isContentManagerCoreTeam([n]),
      );
    },
  },
  {
    /** Mirrors the header's own `canSeeMasterMenus`. */
    id: "master-data",
    match: (p) => startsWithAny(p, ["/ana-veri-yonetimi", "/iyilestirici-faaliyetler"]),
    allows: (roles) =>
      isSuperAdmin(roles) || isContentManagerCoreTeam(roles) || roles.includes("manager"),
  },
];

/** The rule covering a path, if any. */
export function requirementFor(path: string): RouteRequirement | undefined {
  return ROUTE_REQUIREMENTS.find((r) => r.match(path));
}

/**
 * Whether these roles may open this path. A path no rule covers is open to any
 * signed-in user — the gate restricts, it does not become a second allow-list
 * that silently hides ordinary screens.
 */
export function canAccessRoute(
  path: string,
  roleNames: readonly string[],
  isGod = false,
): boolean {
  // Mirrors the backend, where the god flag bypasses the claim check outright.
  if (isGod) return true;

  const requirement = requirementFor(path);
  if (!requirement) return true;
  return requirement.allows(roleNames.map(normalizeRoleName).filter(Boolean));
}
