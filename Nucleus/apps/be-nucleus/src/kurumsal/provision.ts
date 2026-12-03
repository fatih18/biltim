import { randomBytes } from 'node:crypto'
import { type Row, type Sql, query } from '../db'
import { DEFAULT_ROLES } from './settings'

/**
 * First sign-in of an External user: opens the account when none exists. Shaped like the
 * `createUser` route (users + profiles + optional role in one statement); the password is random
 * and nobody learns it, so the account can only be entered through the corporate sign-in.
 */

export type ProvisionDeps = { read: Sql; write: Sql; hash: (plain: string) => Promise<string> }

const defaultDeps = (): ProvisionDeps => ({
  read: query,
  write: query,
  hash: (plain) => Bun.password.hash(plain, { algorithm: 'bcrypt', cost: 10 }),
})

const FIND = 'select id, is_god from main.users where lower(email) = $1 limit 1'

const ROLES_OF = `select r.name from main.user_roles ur join main.roles r on r.id = ur.role_id where ur.user_id = $1`

export type ProvisionResult = 'exists' | 'created' | 'failed' | 'privileged'

export const CREATE = `with u as (
    insert into main.users (email, password, verified_at, email_verified, created_by)
    select $1::text, $2::text, now(), true, null
    where not exists (select 1 from main.users where lower(email) = $1::text)
    on conflict do nothing
    returning id
  ), p as (
    insert into main.profiles (user_id, first_name, last_name, created_by)
    select id, $3, $4, null from u
  ), r as (
    insert into main.user_roles (user_id, role_id, created_by)
    select u.id, found.id, null
    from u
    join lateral (select id from main.roles where $5 <> '' and lower(name) = lower($5) limit 1) found on true
  )
  select id from u`

export function splitName(name: string, email: string): { first: string; last: string } {
  const words = name.trim().split(/\s+/).filter((word) => word !== '')
  if (words.length === 0) return { first: email.split('@')[0] || '-', last: '-' }
  if (words.length === 1) return { first: words[0] ?? '-', last: '-' }
  return { first: words.slice(0, -1).join(' '), last: words[words.length - 1] ?? '-' }
}

const allowedRole = (role: string): string =>
  DEFAULT_ROLES.find((known) => known.toLowerCase() === role.trim().toLowerCase()) ?? ''

/**
 * An External IdP is somebody else's directory: it may only sign in accounts that hold no role
 * beyond the allow-list (or none), never a godmin or a staff account that shares the address.
 */
async function isPrivileged(row: Row, read: Sql): Promise<boolean> {
  if (row.is_god === true) return true
  const roles = await read(ROLES_OF, [String(row.id)])
  return roles.some((role) => typeof role.name === 'string' && role.name !== '' && allowedRole(role.name) === '')
}

export async function ensureAccount(
  input: { email: string; name: string; defaultRole: string },
  deps: ProvisionDeps = defaultDeps(),
): Promise<ProvisionResult> {
  const email = input.email.trim().toLowerCase()
  try {
    const found = (await deps.read(FIND, [email]))[0]
    if (found) return (await isPrivileged(found, deps.read)) ? 'privileged' : 'exists'
    const password = await deps.hash(randomBytes(48).toString('base64'))
    const { first, last } = splitName(input.name, email)
    const rows = await deps.write(CREATE, [email, password, first, last, allowedRole(input.defaultRole)])
    const id = rows[0]?.id
    if (id === undefined || id === null) return 'exists'
    console.info(`[kurumsal] kurumsal girişle yeni hesap açıldı: ${String(id)}`)
    return 'created'
  } catch (error) {
    console.warn(`[kurumsal] hesap açılamadı: ${error instanceof Error ? error.name : 'Error'}`)
    return 'failed'
  }
}
