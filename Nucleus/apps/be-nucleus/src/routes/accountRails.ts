import { query, type Row, type Sql, transaction } from '../db'

/** A role name as a row or body carries it. */
type Cell = Row[string]
import { KEY_USER_ROLE } from '../guards/caller'
import { KEY_USER_LOCK_SQL, syncKeyUsers } from '../keyUsers'

/**
 * The rails of the users screen: who outranks whom, and the one rule that
 * keeps the install reachable (a last usable key account always remains).
 *
 * Key users are the Merkez Ekip role plus the system account (`users.is_god`).
 * The nucleus role 'godmin' is derived from Merkez Ekip by `syncKeyUsers()`
 * and is never given or taken by hand.
 */

const GODMIN_ROLE = 'godmin'

export const SYSTEM_ACCOUNT_MESSAGE = 'Sistem hesabı (godmin) bu ekrandan değiştirilemez.'
export const KEY_ACCOUNT_MESSAGE = 'Merkez Ekip hesabını yalnız Merkez Ekip değiştirebilir.'
export const GODMIN_ROLE_MESSAGE = 'godmin rolü elle verilmez ve alınmaz; Merkez Ekip rolü aynı yetkileri taşır.'
export const LAST_KEY_ACCOUNT_MESSAGE =
  'En az bir kullanılabilir Merkez Ekip ya da sistem hesabı kalmalı; bu işlem son anahtar hesabı devre dışı bırakır.'

/* ───────────────────────── rank ───────────────────────── */

/**
 * Merkez Ekip holds every permission the godmin has, so it ranks with it.
 * Super Admin is below: it manages the plant roles and other Super Admins,
 * never a key user. A role not named here ranks with the plant roles (0).
 */
const RANK: Record<string, number> = {
  [GODMIN_ROLE]: 3,
  [KEY_USER_ROLE]: 3,
  'super admin': 1,
}
const TOP_RANK = 3

export type Ranked = { isGod: boolean; isSystem?: boolean; roles: string[] }

const normal = (name: Cell) => String(name ?? '').trim().toLowerCase()

export const isGodminRole = (name: Cell) => normal(name) === GODMIN_ROLE
export const isKeyUserRole = (name: Cell) => normal(name) === KEY_USER_ROLE

export function roleRank(name: Cell): number {
  return RANK[normal(name)] ?? 0
}

/** The highest rank among someone's roles; the god flag alone is enough. */
export function highestRank(who: Ranked): number {
  if (who.isGod) return TOP_RANK
  return who.roles.reduce((max, r) => Math.max(max, roleRank(r)), 0)
}

/** A key account: the system account, or one holding Merkez Ekip (or the derived godmin role). */
export function isKeyAccount(isSystem: boolean, roles: string[]): boolean {
  return isSystem || roles.some((r) => isGodminRole(r) || isKeyUserRole(r))
}

/**
 * May this caller hand out this role? The godmin role: nobody, it is derived.
 * A key user hands out every other role. Anyone else: a role they hold, or one
 * ranked below their highest, so Merkez Ekip never comes from a Super Admin.
 */
export function mayAssignRole(caller: Ranked, roleName: Cell): boolean {
  if (isGodminRole(roleName)) return false
  if (caller.isGod) return true
  const name = normal(roleName)
  if (caller.roles.some((r) => normal(r) === name)) return true
  return roleRank(name) < highestRank(caller)
}

/**
 * May this caller change this account? The system account only by itself.
 * Otherwise a key user may change anyone, and everyone else only accounts that
 * do not outrank them.
 */
export function mayTarget(caller: Ranked, target: Ranked): boolean {
  if (target.isSystem) return caller.isSystem === true
  if (caller.isGod) return true
  return highestRank(target) <= highestRank(caller)
}

/* ───────────────────────── last usable key account ───────────────────────── */

/**
 * Is some OTHER account a usable key account? Usable = active, not locked,
 * not inside a timed lock-out; a NULL is_active counts as active. Key = the
 * system flag or an active Merkez Ekip / godmin assignment (as `isKeyAccount`).
 */
export async function otherKeyAccountRemains(sql: Sql, exceptUserId: string): Promise<boolean> {
  const rows = await sql(
    `select 1
       from main.users u
      where u.id::text <> $1
        and coalesce(u.is_active, true)
        and u.is_locked is not true
        and (u.locked_until is null or u.locked_until < now())
        and (u.is_god is true
             or exists (select 1
                          from main.user_roles ur
                          join main.roles r on r.id = ur.role_id
                         where ur.user_id = u.id
                           and coalesce(ur.is_active, true)
                           and lower(trim(r.name)) in ('${KEY_USER_ROLE}', '${GODMIN_ROLE}')))
      limit 1`,
    [exceptUserId]
  )
  return rows.length > 0
}

export type KeyGuardTarget = { id: string; isKey: boolean }

/**
 * Run `write` unless it would disable the last usable key account. A target
 * that is not a key account passes without a question. Returns the refusal
 * text, or null once `write` has run. Call it inside one transaction after
 * taking KEY_USER_LOCK_SQL, so two simultaneous requests cannot both pass.
 */
export async function guardLastKeyAccount(
  sql: Sql,
  target: KeyGuardTarget,
  write: () => Promise<void>
): Promise<string | null> {
  if (target.isKey && !(await otherKeyAccountRemains(sql, target.id))) return LAST_KEY_ACCOUNT_MESSAGE
  await write()
  return null
}

/**
 * The write behind a delete, a lock or the removal of Merkez Ekip. For a key
 * target: the advisory lock, the check and the write share one transaction.
 * Anyone else is written directly. Resolves to the 409 text or null.
 */
export async function writeKeyGuarded(
  target: KeyGuardTarget,
  write: (sql: Sql) => Promise<void>
): Promise<string | null> {
  if (!target.isKey) {
    await write(query)
    return null
  }
  return transaction(async (sql) => {
    await sql(KEY_USER_LOCK_SQL)
    return guardLastKeyAccount(sql, target, () => write(sql))
  })
}

/* ───────────────────────── derived godmin role ───────────────────────── */

type KeySync = Awaited<ReturnType<typeof syncKeyUsers>>

/**
 * Bring the derived godmin role in line with Merkez Ekip. A failure is logged
 * and answered with null: the change that triggered it stands, and the worker
 * repeats the sync within a minute.
 */
export async function syncKeyUsersSafely(sync: () => Promise<KeySync> = syncKeyUsers): Promise<KeySync | null> {
  try {
    return await sync()
  } catch (error) {
    console.error('[biltim/users] anahtar kullanıcı eşitlemesi yapılamadı', error)
    return null
  }
}
