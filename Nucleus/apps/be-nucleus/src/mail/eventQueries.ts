import type { Sql } from '../db'
import { countOf } from './rows'
import { NOW_UTC } from './queries'

/**
 * The log of the event mails (`main.five_s_event_mails`, one row per event key).
 * `mailed_at` set means taken: the row is written BEFORE anything is sent, by one
 * guarded statement, so of two ticks or two processes only one gets a row back;
 * a failed send clears it and counts an attempt. A row that is taken, or out of
 * attempts, is not due again.
 */

export const CLAIM_EVENT_SQL = `insert into main.five_s_event_mails (event_key, kind, subject_id, mailed_at, attempts)
values ($1::text, $2::text, $3::uuid, ${NOW_UTC}, 0)
on conflict (event_key) do nothing
returning event_key`

/** The retake of a row a failed send gave back. `$2` is the attempt limit. */
export const RETAKE_EVENT_SQL = `update main.five_s_event_mails set mailed_at = ${NOW_UTC}
 where event_key = $1::text and mailed_at is null and attempts < $2::int
returning event_key`

/** `$2` is 1 for a real send failure and 0 for "no provider", which is nobody's fault. */
export const RELEASE_EVENT_SQL = `update main.five_s_event_mails set mailed_at = null, attempts = attempts + $2::int
 where event_key = $1::text and mailed_at is not null
returning attempts`

export async function claimEvent(sql: Sql, key: string, kind: string, subjectId: string, maxAttempts: number): Promise<boolean> {
  if ((await sql(CLAIM_EVENT_SQL, [key, kind, subjectId])).length === 1) return true
  return (await sql(RETAKE_EVENT_SQL, [key, maxAttempts])).length === 1
}

/** Gives the event back after a failed send; answers the attempts used. */
export async function releaseEvent(sql: Sql, key: string, countAttempt: boolean): Promise<number> {
  const rows = await sql(RELEASE_EVENT_SQL, [key, countAttempt ? 1 : 0])
  return countOf(rows[0], 'attempts')
}
