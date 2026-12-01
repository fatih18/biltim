import { transaction } from './db'
import type { Sql } from './db'

/**
 * The database stamps two plan events that nothing else can see afterwards.
 *
 * The notice workers (`planEvents/`) poll, and a poll only knows what the row
 * says now: a plan's date that changed, or a plan sent for approval a second
 * time after Reddet, leave no trace except `updated_at`, which every write
 * refreshes. The trigger writes the trace:
 *
 *   - `status_changed_at`: when `status` last changed (UTC). A submission, a
 *     resubmission after Reddet and an approval each get their own moment, so
 *     each is its own event;
 *   - `date_changed_at` and `previous_planned_date`: when `planned_date` last
 *     moved from one date to another, and from which. Setting a date on a plan
 *     that had none is not a change.
 *
 * It sits under every writer (the plan routes, the generic CRUD, the offline
 * queue) like `findingClosedAt.ts`, needs no column claim and is installed on
 * every start, so an install cannot be missing it. Plans that changed before the
 * trigger existed carry no stamp and are never announced as new events.
 */
export const PLAN_STAMP_STATEMENTS: readonly string[] = [
  `create or replace function main.five_s_stamp_plan_events()
returns trigger
language plpgsql
as $$
begin
  if new.status is distinct from old.status then
    new.status_changed_at := (now() at time zone 'utc');
  end if;
  if new.planned_date is distinct from old.planned_date and old.planned_date is not null and new.planned_date is not null then
    new.date_changed_at := (now() at time zone 'utc');
    new.previous_planned_date := old.planned_date;
  end if;
  return new;
end;
$$`,
  'drop trigger if exists five_s_audit_plans_stamp_events on main.five_s_audit_plans',
  `create trigger five_s_audit_plans_stamp_events
  before update of status, planned_date on main.five_s_audit_plans
  for each row
  execute function main.five_s_stamp_plan_events()`,
]

/** A lock that cannot be had in 5 seconds fails the install instead of queueing the API behind it (same reasoning as `findingClosedAt.ts`). */
export const PLAN_STAMP_LOCK_TIMEOUT_SQL = "set local lock_timeout = '5s'"

export async function installPlanStamps(sql: Sql): Promise<void> {
  await sql(PLAN_STAMP_LOCK_TIMEOUT_SQL)
  for (const statement of PLAN_STAMP_STATEMENTS) await sql(statement)
}

/** Boot step: never throws; a failure is one log line and the next start tries again. */
export async function applyPlanStamps(
  install: () => Promise<void> = () => transaction(installPlanStamps),
  log: { error: (line: string) => void } = console
): Promise<boolean> {
  try {
    await install()
    return true
  } catch (error) {
    const why = error instanceof Error ? error.message : String(error)
    log.error(`[boot] plan olay damgası tetikleyicisi kurulamadı: ${why}. Değişiklik geri alındı; tarih değişikliği ve onay bildirimleri sonraki açılışa kadar yazılmaz.`)
    return false
  }
}
