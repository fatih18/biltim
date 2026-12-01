import { PHOTO_COLUMNS } from './photoReport'

/**
 * A finding's place for a report: its own `location_name`, and when that is
 * empty or blank (R47 c) the department of the audit it came out of (alias
 * `a`, the LEFT JOIN of five_s_audits on f.audit_id). A cell that prints the
 * place must never be empty when the finding's audit knows it.
 */
export const FINDING_PLACE = `coalesce(nullif(trim(f.location_name), ''), a.department_name)`

/**
 * "Termini Geçmiş Aksiyonlar": open findings past their termin, oldest first.
 *
 * `where` is the finding filter (alias `f`), `todayParam` the number of the
 * placeholder that carries the plant's today. The photo columns are selected
 * only for the Excel, which draws them: the dashboard's JSON has no use for up
 * to 500 rows of photo arrays.
 */
export function overdueActionsSql(where: string, todayParam: number, withPhotos: boolean): string {
  const photos = withPhotos ? `, ${PHOTO_COLUMNS}` : ''
  return `SELECT f.id, f.finding_no, ${FINDING_PLACE} AS location_name, f.finding_type, f.description,
                f.action_to_take, f.due_date, f.responsible_name, f.detected_date,
                ($${todayParam}::date - f.due_date)::int AS overdue_days${photos}
         FROM five_s_findings f
         LEFT JOIN five_s_audits a ON a.id = f.audit_id
         WHERE ${where} AND f.status = 'open'
           AND f.due_date IS NOT NULL AND f.due_date < $${todayParam}::date
         ORDER BY f.due_date ASC LIMIT 500`
}

/**
 * An audit that still exists in the app (alias `a`, five_s_audits).
 *
 * Deleting a plan from the home page removes the plan row only; the audit it
 * produced stays, its `plan_id` pointing at nothing, so "Bölge Bazında
 * Puanlar" kept drawing bars for a place whose audits the customer had
 * deleted. An audit counts when it has no plan at all (filed outside the
 * planner) or its plan is still there: active and not cancelled. The Bulgular
 * page and its export are not narrowed by this (findings stay actionable
 * there); the reports' finding aggregates are, through LIVE_FINDING.
 */
export const LIVE_AUDIT = `(a.plan_id IS NULL OR EXISTS (
    SELECT 1 FROM five_s_audit_plans live_p
     WHERE live_p.id = a.plan_id AND coalesce(live_p.is_active, true)
       AND coalesce(live_p.status, '') <> 'cancelled'))`

/**
 * A finding that counts on the reports dashboard (alias `f`, five_s_findings):
 * its audit is live by LIVE_AUDIT, so the finding cards agree with the audit
 * cards after a plan is deleted or cancelled. A finding with no audit at all
 * stays; one whose audit row is gone or inactive does not. The audit is
 * matched in a subquery of its own, so the clause carries no parameter and
 * fits any query that names the finding `f`.
 */
export const LIVE_FINDING = `(f.audit_id IS NULL OR EXISTS (
    SELECT 1 FROM five_s_audits a
     WHERE a.id = f.audit_id AND a.is_active = true AND ${LIVE_AUDIT}))`

/** Finding counts by finding type (alias `f`, `where` the finding filter); an empty type reads "Belirtilmemiş". */
export const byFindingTypeSql = (where: string) =>
  `SELECT coalesce(nullif(trim(f.finding_type), ''), 'Belirtilmemiş') AS finding_type,
          count(*)::int AS count,
          count(*) FILTER (WHERE f.status = 'open')::int AS open_findings,
          count(*) FILTER (WHERE f.status = 'in_progress')::int AS in_progress_findings,
          count(*) FILTER (WHERE f.status = 'closed')::int AS closed_findings
     FROM five_s_findings f WHERE ${where}
    GROUP BY 1 ORDER BY count DESC, 1 ASC`
