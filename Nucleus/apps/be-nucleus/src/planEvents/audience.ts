import type { Sql } from '../db'
import { canonicalId } from '../guards/businessRules'
import { textOf } from '../mail/rows'
import type { EventKind } from './types'

/**
 * Who each event goes to (customer note 30.11.2026, row 76):
 *
 *   created         team, field managers, Merkez Ekip
 *   date_changed    team, field managers, Merkez Ekip
 *   completed       team, field managers, Merkez Ekip, the location's manager (müdür)
 *   submitted       Merkez Ekip
 *   edited          team
 *   single_finding  Merkez Ekip, field managers
 *
 * "Team" is the plan's leader and its active members, "field managers" the
 * location's `field_manager_user_ids`, "Merkez Ekip" the active accounts that
 * hold the `Content Manager Core Team` role (a godmin or Super Admin who does
 * not hold it is not on the list) and the manager the location's
 * `manager_user_id`. Whoever caused the event is NOT left out: the plan carries
 * no "last changed by", so everyone named gets it.
 */
export const CENTRAL_ROLE = 'Content Manager Core Team'

export type AudienceParts = {
  leaderId: string
  memberIds: string[]
  fieldManagerIds: string[]
  centralIds: string[]
  managerId: string
}

/** What both resolvers take (`resolveAudience` for mail, `noticeRecipientIds` for the bell): the team first, then everybody else. */
export type EventPeople = { leaderId: string; memberIds: string[]; fieldManagerIds: string[] }

export function eventPeople(kind: EventKind, parts: AudienceParts): EventPeople {
  const { leaderId, memberIds, fieldManagerIds, centralIds, managerId } = parts
  switch (kind) {
    case 'created':
    case 'date_changed':
      return { leaderId, memberIds, fieldManagerIds: [...fieldManagerIds, ...centralIds] }
    case 'completed':
      return { leaderId, memberIds, fieldManagerIds: [...fieldManagerIds, ...centralIds, managerId] }
    case 'submitted':
      return { leaderId: '', memberIds: [], fieldManagerIds: centralIds }
    case 'edited':
      return { leaderId, memberIds, fieldManagerIds: [] }
    case 'single_finding':
      return { leaderId: '', memberIds: [], fieldManagerIds: [...centralIds, ...fieldManagerIds] }
  }
}

/** Every id the audience can contain, canonical and once, for one `readUsers`. */
export function wantedIds(people: EventPeople): string[] {
  return [...new Set([people.leaderId, ...people.memberIds, ...people.fieldManagerIds].map((id) => canonicalId(id)).filter(Boolean))]
}

/** The active accounts holding the Merkez Ekip role. */
export async function readCentralIds(sql: Sql): Promise<string[]> {
  const rows = await sql(
    `select distinct u.id::text as id
       from main.users u join main.user_roles ur on ur.user_id = u.id join main.roles r on r.id = ur.role_id
      where r.name = $1 and u.is_active is not false`,
    [CENTRAL_ROLE]
  )
  return rows.map((row) => textOf(row, 'id')).filter(Boolean)
}
