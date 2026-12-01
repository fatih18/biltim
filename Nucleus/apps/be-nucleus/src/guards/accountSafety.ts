import { query } from '../db'
import { type RuleContext, canonicalId, pathId, refuse, toSnakeKeys } from './businessRules'
import { type Caller, carriesCredentials, isSystemAccount, resolveCaller } from './caller'
import { SYSTEM_ROLE_NAMES, roleNames, userTargets } from './accountSafetyQueries'
import { RESERVED_ROLE_NAME_MESSAGE, normalRoleName, takesReservedName } from './roleNameRule'

/*
 * Account safety for nucleus's generic and admin routes.
 *
 * Merkez Ekip is the key-user role, equal to godmin; each key user also holds
 * nucleus's `godmin` role as a derived grant, so nucleus's godmin-only routes
 * are open to about six people. `users.is_god` marks the one SYSTEM account.
 * Deleting, locking, setting a password and changing roles are done through
 * the users screen's own routes (`/biltim/users*`), where the safety rules
 * live. These rules refuse the same changes on the routes that go around them.
 *
 * Four families, each a list of PATH FAMILIES to re-read on every
 * nucleus-core-ts upgrade (a new admin or generic route is not covered):
 *  A  `/auth/admin` and below, any method: the system account only.
 *  B  generic `users` writes: the system account is the system caller's, a
 *     key account the key callers'; deleting and account-state or password
 *     fields are the system caller's.
 *  C  generic `userRoles` writes: the system caller only.
 *  D  the six named roles are never deleted, renamed or deactivated, and no
 *     role is created or renamed to one of their names (roleNameRule.ts).
 * GET is never judged, except under A.
 */

type Json = string | number | boolean | null | Json[] | { [key: string]: Json }
type Fields = { [key: string]: Json }
/** A field set with its keys folded to snake_case. */
type Folded = ReturnType<typeof toSnakeKeys>

const SYSTEM_ONLY_MESSAGE =
  'Bu işlem yalnız sistem hesabına açıktır. Kullanıcı işlemleri Kullanıcılar ekranından yapılır.'
const SYSTEM_TARGET_MESSAGE = 'Sistem hesabı (godmin) değiştirilemez.'
const KEY_TARGET_MESSAGE = 'Merkez Ekip hesabını yalnız Merkez Ekip değiştirebilir.'
const DELETE_MESSAGE = 'Hesap silme Kullanıcılar ekranından yapılır.'
const STATE_MESSAGE = 'Hesap durumu ve şifre Kullanıcılar ekranından değiştirilir.'
const ROLES_MESSAGE = 'Roller Kullanıcılar ekranından verilir ve alınır.'
const SYSTEM_ROLE_MESSAGE = 'Sistem rolü silinemez, adı değiştirilemez ve pasife alınamaz.'
const UNREADABLE_MESSAGE = 'İstek gövdesi okunamadı.'

/** Columns that decide whether an account may sign in, and how. */
const ACCOUNT_STATE_FIELDS = new Set([
  'is_god',
  'is_locked',
  'locked_until',
  'is_active',
  'password',
  'failed_login_attempts',
])

const AUTH_ADMIN = /^\/auth\/admin(\/|$)/
const USERS_COLLECTION = /^\/users$/
const USERS_BULK = /^\/users\/bulk$/
const USERS_ITEM = /^\/users\/([^/]+)$/
const USER_ROLES = /^\/(userRoles|user_roles)(\/[^/]+)?$/
const ROLES_COLLECTION = /^\/roles$/
const ROLES_BULK =/^\/roles\/bulk$/
const ROLES_ITEM = /^\/roles\/([^/]+)$/
const WRITES = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

const isFields = (value: Json): value is Fields =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

/** The path with doubled and trailing slashes folded away. */
const normalise = (pathname: string): string => {
  const folded = pathname.replace(/\/{2,}/g, '/').replace(/\/+$/, '')
  return folded === '' ? '/' : folded
}

/** What a write names: the ids it targets and the field sets it carries. */
type Payload = { ids: string[]; fields: Folded[] }

/** The request's JSON body, or undefined when it is missing or cannot be parsed. */
async function readJson(request: Request): Promise<Json | undefined> {
  try {
    const parsed: Json = await request.clone().json()
    return parsed
  } catch {
    return undefined
  }
}

const idOf = (value: Json): string => canonicalId(isFields(value) ? value.id : value)

/**
 * The targets and field sets of a write. A bulk POST is an array of payloads,
 * a bulk PUT an array of `{ id, data }`, a bulk DELETE an array of ids. Returns
 * undefined when the body cannot be read as that shape.
 */
async function readPayload(request: Request, method: string, bulk: boolean, itemId: string): Promise<Payload | undefined> {
  if (method === 'DELETE' && !bulk) return { ids: [itemId], fields: [] }
  const body = await readJson(request)
  if (body === undefined) return undefined
  if (!bulk) {
    if (!isFields(body)) return undefined
    return { ids: itemId ? [itemId] : [], fields: [toSnakeKeys(body)] }
  }
  if (!Array.isArray(body)) return undefined
  const ids: string[] = []
  const fields: Folded[] = []
  for (const item of body) {
    if (method === 'DELETE') ids.push(idOf(item))
    else if (!isFields(item)) return undefined
    else if (method === 'PUT') {
      ids.push(idOf(item))
      const data = item.data
      if (data === undefined || !isFields(data)) return undefined
      fields.push(toSnakeKeys(data))
    } else fields.push(toSnakeKeys(item))
  }
  return { ids, fields }
}

export async function enforceAccountSafety(ctx: RuleContext): Promise<Response | undefined> {
  const { request } = ctx
  if (!carriesCredentials(request)) return undefined
  const method = request.method.toUpperCase()
  const path = normalise(new URL(request.url).pathname)
  const read = ctx.read ?? query

  let lookup: Promise<Caller | null> | undefined
  const who = (): Promise<Caller | null> => {
    if (ctx.caller !== undefined) return Promise.resolve(ctx.caller)
    lookup ??= resolveCaller(request, read).catch(() => null)
    return lookup
  }
  const unidentified = () => refuse('Oturum doğrulanamadı; lütfen yeniden giriş yapın.', 401)

  /** Rules A and C: nobody but the system account. */
  const systemOnly = async (message: string): Promise<Response | undefined> => {
    const caller = await who()
    if (!caller) return unidentified()
    return isSystemAccount(caller) ? undefined : refuse(message, 403)
  }

  if (AUTH_ADMIN.test(path)) return systemOnly(SYSTEM_ONLY_MESSAGE)
  if (!WRITES.has(method)) return undefined
  if (USER_ROLES.test(path)) return systemOnly(ROLES_MESSAGE)

  const usersBulk = USERS_BULK.test(path)
  const userItem = usersBulk ? null : USERS_ITEM.exec(path)
  if (usersBulk || userItem || (USERS_COLLECTION.test(path) && method === 'POST')) {
    const caller = await who()
    if (!caller) return unidentified()
    if (isSystemAccount(caller)) return undefined
    const payload = await readPayload(request, method, usersBulk, pathId(userItem?.[1]))
    if (!payload) return refuse(UNREADABLE_MESSAGE)
    const targets = await userTargets(read, payload.ids.filter(Boolean))
    if (targets.system.length > 0) return refuse(SYSTEM_TARGET_MESSAGE, 403)
    if (targets.key.length > 0 && !caller.isGod) return refuse(KEY_TARGET_MESSAGE, 403)
    if (method === 'DELETE') return refuse(DELETE_MESSAGE, 403)
    if (payload.fields.some((f) => Object.keys(f).some((k) => ACCOUNT_STATE_FIELDS.has(k)))) {
      return refuse(STATE_MESSAGE, 403)
    }
    return undefined
  }

  const rolesBulk = ROLES_BULK.test(path)
  const roleItem = rolesBulk ? null : ROLES_ITEM.exec(path)
  if (rolesBulk || roleItem || ROLES_COLLECTION.test(path)) {
    const payload = await readPayload(request, method, rolesBulk, pathId(roleItem?.[1]))
    if (!payload) return refuse(UNREADABLE_MESSAGE)
    const names = await roleNames(read, payload.ids.filter(Boolean))
    if (takesReservedName({ method, ...payload, bulk: rolesBulk }, names)) return refuse(RESERVED_ROLE_NAME_MESSAGE, 422)
    if (method === 'POST') return undefined
    const protectedIds = payload.ids.filter((id) => SYSTEM_ROLE_NAMES.includes(names.get(id) ?? ''))
    if (protectedIds.length === 0) return undefined
    if (method === 'DELETE') return refuse(SYSTEM_ROLE_MESSAGE, 403)
    // Single write: one field set for the one role. Bulk PUT: field set i belongs to id i.
    const changes = payload.fields.some((f, i) => changesRole(f, names.get(payload.ids[rolesBulk ? i : 0] ?? '') ?? ''))
    return changes ? refuse(SYSTEM_ROLE_MESSAGE, 403) : undefined
  }
  return undefined
}

/** Whether a field set renames a role to a different name or switches it off. */
function changesRole(fields: Folded, currentName: string): boolean {
  if (!SYSTEM_ROLE_NAMES.includes(currentName)) return false
  const name = fields.name
  if (name !== undefined && normalRoleName(name) !== currentName) return true
  const active = fields.is_active
  return active === false || active === 'false'
}
