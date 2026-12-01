import type { Row } from '../db'
import { SYSTEM_ROLE_NAMES } from './accountSafetyQueries'

/** A cell or body value as the guard reads it. */
type Cell = Row[string]

/**
 * The six system role names are reserved. The code compares role names after
 * `trim` and lower-casing (SQL `lower(trim(name))`, JS `trim().toLowerCase()`),
 * so a second role that differs only in case or padding ("GODMIN", " Auditor ")
 * would be read as the system role and carry its power. Creating one, or
 * renaming any role to one, is refused.
 */

export const RESERVED_ROLE_NAME_MESSAGE =
  'Bu rol adı sistem rollerine ayrılmıştır (büyük/küçük harf ve boşluk farkı sayılmaz); başka bir ad seçin.'

/** The one comparison for role names: trimmed, lower-cased. */
export const normalRoleName = (name: Cell): string => String(name ?? '').trim().toLowerCase()

export const isReservedRoleName = (name: Cell): boolean => SYSTEM_ROLE_NAMES.includes(normalRoleName(name))

type Fields = { [key: string]: Cell }

/**
 * Does any field set in this role write take a reserved name that is not the
 * role's own? A create (POST) never may. An update may keep a system role's
 * name (a write that leaves it unchanged), never take another's. Bulk PUT: field
 * set i belongs to id i; a single write has one id.
 *
 * @param currentNames the stored, normalised name of each role id
 */
export function takesReservedName(
  write: { method: string; ids: string[]; fields: Fields[]; bulk: boolean },
  currentNames: Map<string, string>
): boolean {
  return write.fields.some((fields, index) => {
    if (fields.name === undefined || !isReservedRoleName(fields.name)) return false
    if (write.method === 'POST') return true
    const id = write.ids[write.bulk ? index : 0] ?? ''
    return (currentNames.get(id) ?? '') !== normalRoleName(fields.name)
  })
}
