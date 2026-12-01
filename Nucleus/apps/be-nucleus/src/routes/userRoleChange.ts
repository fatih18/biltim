import { transaction } from '../db'
import { KEY_USER_LOCK_SQL, type KeyUserSync, type Transact, syncKeyUsersIn } from '../keyUsers'
import { guardLastKeyAccount, isKeyUserRole } from './accountRails'

/**
 * Giving or taking one role, as ONE transaction.
 *
 * Merkez Ekip carries the derived `godmin` role (keyUsers.ts). If the role row
 * and its derived grant were written separately, a failed sync would leave a
 * person without Merkez Ekip but still holding godmin until the worker's next
 * pass. Here the role row and the sync commit together, or neither does, and the
 * caller signs nobody out until the commit has happened.
 */

export type RoleChange = {
  userId: string
  roleId: string
  roleName: string
  assigned: boolean
  /** Who writes the row (`created_by`). */
  actorId: string
  /** The target is a key account (system account, Merkez Ekip or godmin holder). */
  targetIsKey: boolean
}

/** `refusal` is the 409 text (nothing was written); `sync` is what the derived-godmin pass did, null for any other role. */
export type RoleChangeResult = { refusal: string; sync: null } | { refusal: null; sync: KeyUserSync | null }

const DELETE_ROW_SQL = 'delete from main.user_roles where user_id = $1::uuid and role_id = $2::uuid'

/** An inactive row for the same role would sit beside the new one; it goes. */
const REPLACE_ROW_SQL = `with d as (delete from main.user_roles where user_id = $1::uuid and role_id = $2::uuid)
         insert into main.user_roles (user_id, role_id, created_by) values ($1::uuid, $2::uuid, $3::uuid)`

/** Rejects when any statement fails: the transaction has then rolled back and nothing changed. */
export async function changeUserRole(change: RoleChange, tx: Transact = transaction): Promise<RoleChangeResult> {
  const keyRole = isKeyUserRole(change.roleName)
  return tx(async (sql) => {
    if (keyRole) await sql(KEY_USER_LOCK_SQL)
    if (change.assigned) {
      await sql(REPLACE_ROW_SQL, [change.userId, change.roleId, change.actorId])
    } else {
      // Taking Merkez Ekip from a key account must leave another usable one (see accountRails).
      const refusal = await guardLastKeyAccount(sql, { id: change.userId, isKey: change.targetIsKey && keyRole }, async () => {
        await sql(DELETE_ROW_SQL, [change.userId, change.roleId])
      })
      if (refusal) return { refusal, sync: null }
    }
    return { refusal: null, sync: keyRole ? await syncKeyUsersIn(sql) : null }
  })
}
