import type { Sql } from '../db'
import { NOW_UTC } from '../mail/queries'
import { textOf } from '../mail/rows'
import { BELL_TYPE, EVENT_EDIT_GRACE_SECONDS, EVENT_EDIT_QUIET_SECONDS, type FoundEvent, type LookedUpKind } from './types'

/**
 * Finds the four polled events. Every statement answers `id` (the plan or
 * finding) and `source_key`, the dedupe key, and is cut to the window, so a
 * deploy or a late mail provider never announces history. The domain tables
 * hold `timestamp` without a zone, written in UTC: every comparison is against
 * `now() at time zone 'utc'`.
 *
 *   date_changed    only while the plan is `planned` or `rejected` (an admin re-dating a pending or completed audit is no event);
 *                   the plan's `date_changed_at` stamp (planStamps.ts); key carries the NEW date and the stamp,
 *                   so a second change announces again, even back to an earlier date;
 *   submitted       plan in `pending_approval`; key carries `status_changed_at`, so a resubmission after Reddet announces again;
 *   edited          plan in `pending_approval` whose audit, answers or findings (single findings raised inside it too, R74) were written after it was submitted
 *                   (`EVENT_EDIT_GRACE_SECONDS` later, so the submission's own writes do not count) and have
 *                   been quiet for `EVENT_EDIT_QUIET_SECONDS` (a 20-answer edit is one burst, one event); key carries the last write;
 *   single_finding  a finding under a single-finding carrier row that has NO plan (R74 findings inside a planned audit have one).
 *
 * Limit: a deleted answer or finding leaves no row, so a deletion alone is never seen as an edit.
 * Plans with no stamp (changed before the trigger existed) are never events.
 * `$1` window hours, `$2` limit; the mail variant also takes `$3`, the attempt limit.
 */

const PLAN_BASE = `coalesce(p.is_active, true) and p.location_id is not null and p.assigned_team_id is not null`
const WINDOW = (column: string): string => `${column} >= ${NOW_UTC} - make_interval(hours => $1::int)`

/** The plan's own audit rows, never a single finding's carrier row (the same rule as `readPlanMail`). */
const PLAN_AUDIT = `(x.id = p.audit_id or x.plan_id = p.id) and x.is_active is not false and x.source is distinct from 'single_finding'`

/**
 * A finding's write time for the "edited" event: a creation always counts; a later update counts only while
 * the finding is still open, so a field manager closing it (status, after photo) or starting work on it
 * is no audit edit, while an admin's edit of an open finding is.
 */
const FINDING_WRITE = `(case when coalesce(f.status, 'open') = 'open' then greatest(f.updated_at, f.created_at) else f.created_at end)`

const INNER: Record<LookedUpKind, string> = {
  date_changed: `select p.id::text as id,
       'plan-date-' || to_char(p.planned_date, 'YYYYMMDD') || '-' || extract(epoch from p.date_changed_at)::bigint::text || ':' || p.id::text as source_key,
       p.date_changed_at as at
  from main.five_s_audit_plans p
 where ${PLAN_BASE} and p.status in ('planned', 'rejected') and p.planned_date is not null
   and ${WINDOW('p.date_changed_at')}`,
  submitted: `select p.id::text as id,
       'audit-submitted-' || extract(epoch from p.status_changed_at)::bigint::text || ':' || p.id::text as source_key,
       p.status_changed_at as at
  from main.five_s_audit_plans p
 where ${PLAN_BASE} and p.status = 'pending_approval'
   and ${WINDOW('p.status_changed_at')}`,
  edited: `select p.id::text as id,
       'audit-edited-' || extract(epoch from w.last_write)::bigint::text || ':' || p.id::text as source_key,
       w.last_write as at
  from main.five_s_audit_plans p
  join lateral (
    select max(u.t) as last_write from (
      select x.updated_at as t from main.five_s_audits x where ${PLAN_AUDIT}
      union all
      select greatest(r.updated_at, r.created_at) as t
        from main.five_s_audit_answers r join main.five_s_audits x on x.id = r.audit_id where ${PLAN_AUDIT}
      union all
      select ${FINDING_WRITE} as t
        from main.five_s_findings f join main.five_s_audits x on x.id = f.audit_id where ${PLAN_AUDIT}
      union all
      select ${FINDING_WRITE} as t
        from main.five_s_findings f
        join main.five_s_audits c on c.id = f.audit_id and c.source = 'single_finding' and c.plan_id = p.id
    ) u) w on true
 where ${PLAN_BASE} and p.status = 'pending_approval' and p.status_changed_at is not null
   and w.last_write > p.status_changed_at + make_interval(secs => ${EVENT_EDIT_GRACE_SECONDS})
   and w.last_write <= ${NOW_UTC} - make_interval(secs => ${EVENT_EDIT_QUIET_SECONDS})
   and ${WINDOW('w.last_write')}`,
  single_finding: `select f.id::text as id, 'single-finding:' || f.id::text as source_key, f.created_at as at
  from main.five_s_findings f
  join main.five_s_audits c on c.id = f.audit_id
 where f.is_active is not false and c.source = 'single_finding' and c.plan_id is null
   and ${WINDOW('f.created_at')}`,
}

/** Not yet told in the bell: no notification of this type with this source. */
const bellOpen = (kind: LookedUpKind): string =>
  `not exists (select 1 from main.notifications n where n.type = '${BELL_TYPE[kind]}' and n.source = e.source_key)`

/** Not yet handled by the mail: no log row with this key that is taken or out of attempts. */
const MAIL_OPEN = `not exists (select 1 from main.five_s_event_mails m
                 where m.event_key = e.source_key and (m.mailed_at is not null or m.attempts >= $3::int))`

export function eventSql(kind: LookedUpKind, channel: 'bell' | 'mail'): string {
  const open = channel === 'bell' ? bellOpen(kind) : MAIL_OPEN
  return `select e.id, e.source_key from (${INNER[kind]}) e where ${open} order by e.at limit $2::int`
}

function toEvents(rows: Awaited<ReturnType<Sql>>): FoundEvent[] {
  return rows
    .map((row) => ({ id: textOf(row, 'id'), sourceKey: textOf(row, 'source_key') }))
    .filter((event) => event.id !== '' && event.sourceKey !== '')
}

export async function findBellEvents(sql: Sql, kind: LookedUpKind, windowHours: number, limit: number): Promise<FoundEvent[]> {
  return toEvents(await sql(eventSql(kind, 'bell'), [windowHours, limit]))
}

export async function findMailEvents(sql: Sql, kind: LookedUpKind, windowHours: number, limit: number, maxAttempts: number): Promise<FoundEvent[]> {
  return toEvents(await sql(eventSql(kind, 'mail'), [windowHours, limit, maxAttempts]))
}
