/**
 * Who the signed-in user is, read the same way everywhere.
 *
 * Several screens decided "may this person do X" from role NAMES alone and
 * never looked at the install's root account. godmin's power comes from the
 * `is_god` flag on its own row (or a role literally named "godmin"); a gate
 * that only reads role names leaves it out. Measured: godmin could not open a
 * single finding while a Merkez Ekip account could (Notlar 07.10, satır 26).
 *
 * Merkez Ekip ("Content Manager Core Team") is the KEY USER role: it has every
 * permission the godmin has, and the server treats such a caller as isGod. So
 * `isGodminUser` answers true for the `is_god` flag, a role named "godmin" and
 * a role named "Merkez Ekip". The SYSTEM account is narrower: only the
 * `is_god` flag on the user row (`isSystemAccountUser`), never a role name.
 * It is the one protected account; only it can change itself.
 * /auth/me arrives either flat or wrapped in `data`, with the flag on the user
 * and the roles beside it.
 */
const KEY_USER_ROLES = ['godmin', 'content manager core team']

const foldRoleName = (name: string): string => name.trim().toLowerCase()

function read(source: object | null | undefined, key: string) {
  return source ? Reflect.get(source, key) : undefined
}

function isObject(value: object | string | number | boolean | null | undefined): value is object {
  return typeof value === 'object' && value !== null
}

/** The profile object, whether /auth/me came flat or wrapped in `data`. */
function profileOf(user: object): object {
  const data = read(user, 'data')
  return isObject(data) ? data : user
}

function hasSystemFlag(me: object): boolean {
  return [me, read(me, 'user')].some(
    (holder) => isObject(holder) && (read(holder, 'is_god') === true || read(holder, 'isGod') === true)
  )
}

function roleNamesOf(me: object): string[] {
  const roles = read(me, 'roles')
  if (!Array.isArray(roles)) return []
  return roles.map((role) => {
    const name = isObject(role) ? read(role, 'name') : undefined
    return typeof name === 'string' ? foldRoleName(name) : ''
  })
}

/** Key user: the system flag, the godmin role or the Merkez Ekip role. */
export function isGodminUser(user: unknown): boolean {
  if (!user || typeof user !== 'object') return false
  const me = profileOf(user)
  if (hasSystemFlag(me)) return true
  return roleNamesOf(me).some((name) => KEY_USER_ROLES.includes(name))
}

/** The system account: the `is_god` flag on its own row, never a role name. */
export function isSystemAccountUser(user: Parameters<typeof isGodminUser>[0]): boolean {
  if (!user || typeof user !== 'object') return false
  return hasSystemFlag(profileOf(user))
}

/** The signed-in user's id, wherever /auth/me put it. */
export function currentUserIdOf(user: unknown): string {
  if (!user || typeof user !== 'object') return ''
  const envelope = user as { data?: unknown }
  const me = (envelope.data ?? user) as { id?: unknown; user?: { id?: unknown } }
  return String(me.user?.id ?? me.id ?? '')
}
