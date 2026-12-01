import { canonicalId } from './businessRules'
import type { Read } from './caller'

/**
 * The six roles the code refers to by name. They keep their name and stay
 * active, whoever asks: rename or delete one and every check that compares
 * role names silently stops matching.
 */
export const SYSTEM_ROLE_NAMES: readonly string[] = [
  'godmin',
  'super admin',
  'content manager core team',
  'manager',
  'field manager',
  'auditor',
]

export type UserTargets = { system: string[]; key: string[] }

/**
 * Among these user ids: the SYSTEM accounts (`users.is_god is true`) and the
 * KEY accounts (the system account, or an active grant of the godmin or the
 * Merkez Ekip role).
 */
export async function userTargets(read: Read, ids: string[]): Promise<UserTargets> {
  if (ids.length === 0) return { system: [], key: [] }
  const rows = await read(
    `select u.id::text as id, (u.is_god is true) as is_system,
            (u.is_god is true
             or exists (select 1 from main.user_roles ur join main.roles r on r.id = ur.role_id
                         where ur.user_id = u.id and coalesce(ur.is_active, true)
                           and lower(trim(r.name)) in ('godmin', 'content manager core team'))) as is_key
       from main.users u
      where u.id::text = any($1::text[])`,
    [ids]
  )
  const system: string[] = []
  const key: string[] = []
  for (const row of rows) {
    const id = canonicalId(row.id)
    if (row.is_system === true) system.push(id)
    if (row.is_key === true) key.push(id)
  }
  return { system, key }
}

/** The stored name (lower-cased, trimmed) of each of these roles, by canonical id. */
export async function roleNames(read: Read, ids: string[]): Promise<Map<string, string>> {
  const names = new Map<string, string>()
  if (ids.length === 0) return names
  const rows = await read(
    `select r.id::text as id, lower(trim(r.name)) as name from main.roles r where r.id::text = any($1::text[])`,
    [ids]
  )
  for (const row of rows) names.set(canonicalId(row.id), String(row.name ?? ''))
  return names
}
