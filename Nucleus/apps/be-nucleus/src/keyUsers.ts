import { type Sql, transaction as dbTransaction } from './db'

/**
 * Merkez Ekip is the KEY USER role: it holds everything the godmin holds.
 *
 * The app's own checks count it through `callerById` (isGod). nucleus's generic
 * CRUD reads the role NAMED `godmin` only, so every user with an ACTIVE Merkez
 * Ekip assignment also gets a DERIVED `godmin` assignment, and loses it when
 * Merkez Ekip goes. The derived row carries a fixed sentinel in `created_by`
 * (DERIVED_MARK, a fixed UUID; nucleus's own nil-UUID actor is another value). No screen,
 * seed or nucleus route writes it (they write a real account id or null), so it never collides with a row a person
 * gave. Only a row carrying the sentinel is ever revoked; the hand-given godmin
 * row of a user WITHOUT Merkez Ekip is never touched (only boot adoption or a
 * reactivation by GRANT remarks a row).
 *
 * `users.is_god` is never written here: the flag marks the protected SYSTEM
 * account, and those accounts are left to `godminRole.ts`.
 */

/** `created_by` of a derived godmin row. No account has this id and nucleus never writes it; the column is a plain uuid with no foreign key. */
export const DERIVED_MARK = '00000000-0000-4000-8000-6b6579757372'

/** One writer at a time across processes and passes; held until the transaction ends. */
export const KEY_USER_LOCK_SQL = "select pg_advisory_xact_lock(hashtext('biltim_key_users'))"

export type KeyUserSync = { adopted: string[]; granted: string[]; revoked: string[] }

export type Transact = <T>(work: (sql: Sql) => Promise<T>) => Promise<T>

/** A Merkez Ekip assignment that is switched on, for the user bound as `u`. */
const ACTIVE_KEY_ROW = `select 1 from main.user_roles kur
          join main.roles krole on krole.id = kur.role_id
         where kur.user_id = u.id and coalesce(kur.is_active, true) and lower(trim(krole.name)) = 'content manager core team'`

/**
 * 1. ADOPT (boot only): a godmin role given by hand before this rule must not
 * lose its holder's screens. Its holder (no flag, no Merkez Ekip) becomes a
 * Merkez Ekip user and its godmin row is remarked DERIVED_MARK: Merkez Ekip owns
 * the godmin role from then on, so removing Merkez Ekip later removes godmin too.
 * Needs the Merkez Ekip role to exist.
 */
export const ADOPT_SQL = `with legacy as (
  select u.id as user_id, kr.id as key_role_id, gr.id as godmin_role_id
    from main.users u
    join main.user_roles g on g.user_id = u.id and coalesce(g.is_active, true) and g.created_by is distinct from '${DERIVED_MARK}'::uuid
    join main.roles gr on gr.id = g.role_id and lower(trim(gr.name)) = 'godmin'
    join main.roles kr on lower(trim(kr.name)) = 'content manager core team'
   where u.is_god is not true
     and not exists (${ACTIVE_KEY_ROW})
),
remarked as (
  update main.user_roles ur set created_by = '${DERIVED_MARK}'::uuid, updated_at = now()
    from legacy l
   where ur.user_id = l.user_id and ur.role_id = l.godmin_role_id
  returning ur.user_id
),
reactivated as (
  update main.user_roles ur set is_active = true, updated_at = now()
    from legacy l
   where ur.user_id = l.user_id and ur.role_id = l.key_role_id
  returning ur.user_id
),
inserted as (
  insert into main.user_roles (user_id, role_id)
  select l.user_id, l.key_role_id from legacy l
   where not exists (select 1 from main.user_roles ur where ur.user_id = l.user_id and ur.role_id = l.key_role_id)
  returning user_id
)
select user_id from legacy`

/**
 * 2. GRANT: every active Merkez Ekip user (not the system account) holds an active godmin row. A new row
 * carries the sentinel. An active existing row keeps its `created_by`; a switched-off one is switched
 * on AND remarked, so it goes with Merkez Ekip.
 */
export const GRANT_SQL = `with key_users as (
  select u.id as user_id
    from main.users u
   where u.is_god is not true
     and exists (${ACTIVE_KEY_ROW})
),
godmin as (select id from main.roles where lower(trim(name)) = 'godmin'),
inserted as (
  insert into main.user_roles (user_id, role_id, created_by)
  select k.user_id, g.id, '${DERIVED_MARK}'::uuid from key_users k cross join godmin g
   where not exists (select 1 from main.user_roles ur where ur.user_id = k.user_id and ur.role_id = g.id)
  returning user_id
),
reactivated as (
  update main.user_roles ur set is_active = true, created_by = '${DERIVED_MARK}'::uuid, updated_at = now()
    from key_users k, godmin g
   where ur.user_id = k.user_id and ur.role_id = g.id and ur.is_active = false
  returning ur.user_id
)
select user_id from inserted union select user_id from reactivated`

/** 3. REVOKE: a godmin row carrying the sentinel whose owner no longer holds an active Merkez Ekip row goes. */
export const REVOKE_SQL = `delete from main.user_roles ur
  using main.roles gr, main.users u
  where gr.id = ur.role_id and lower(trim(gr.name)) = 'godmin'
    and ur.created_by = '${DERIVED_MARK}'::uuid
    and u.id = ur.user_id and u.is_god is not true
    and not exists (${ACTIVE_KEY_ROW})
  returning ur.user_id`

/** 4. Sessions: nucleus carries role names in the token; a fresh sign-in makes it match. */
export const SESSIONS_SQL = 'delete from main.user_sessions where user_id = any($1::uuid[])'

const ids = (rows: Array<Record<string, unknown>>): string[] => rows.map((row) => String(row.user_id))

export type KeyUserSyncOptions = {
  /** Boot only: adopt hand-given godmin holders. A later pass would undo a revoked Merkez Ekip. */
  adopt?: boolean
}

/**
 * The pass inside a transaction the caller already holds, so a role change and
 * its sync commit or roll back together. Adopt (when asked), grant, revoke, then
 * sign out whoever was granted or revoked (adopted users keep their sessions).
 */
export async function syncKeyUsersIn(sql: Sql, options: KeyUserSyncOptions = {}): Promise<KeyUserSync> {
  await sql(KEY_USER_LOCK_SQL)
  const adopted = options.adopt === true ? ids(await sql(ADOPT_SQL)) : []
  const granted = ids(await sql(GRANT_SQL))
  const revoked = ids(await sql(REVOKE_SQL))
  const signedOut = [...new Set([...granted, ...revoked])]
  if (signedOut.length > 0) await sql(SESSIONS_SQL, [signedOut])
  return { adopted, granted, revoked }
}

/** One pass, one transaction. Safe to repeat. */
export async function syncKeyUsers(tx: Transact = dbTransaction, options: KeyUserSyncOptions = {}): Promise<KeyUserSync> {
  return tx((sql) => syncKeyUsersIn(sql, options))
}

/** The log line for a pass that changed something; null when nothing did. */
export function keyUserSyncLog(result: KeyUserSync): string | null {
  const { adopted, granted, revoked } = result
  if (adopted.length + granted.length + revoked.length === 0) return null
  const list = (label: string, users: string[]) => `${label} ${users.length}${users.length ? ` (${users.join(', ')})` : ''}`
  return `[anahtar kullanici] ${list('devralınan', adopted)}; ${list('godmin rolü verilen', granted)}; ${list('godmin rolü alınan', revoked)}`
}
