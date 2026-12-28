import type { Read } from './caller'

/**
 * A plan that was sent, approved or sent back, or that has an audit recorded,
 * carries that record: deleting, deactivating or cancelling it takes the audit
 * and its findings out of every report (LIVE_AUDIT). Müdür holds the table
 * claims on plans, so only this keeps that to Merkez Ekip, Super Admin and the
 * godmin. A plan still `planned` with nothing recorded stays Müdür's to remove.
 *
 * The audit is looked for as well as the status: a sent audit can be put back to
 * planning, and its plan must not become removable by that detour.
 */
export const FINISHED_PLAN_MESSAGE =
  'Denetimi kaydedilmiş bir planı yalnız Merkez Ekip, Super Admin ve godmin silebilir, pasife alabilir ya da iptal edebilir.'

const FINISHED = new Set(['pending_approval', 'completed', 'rejected'])

const storedPlan = async (read: Read, planId: string) =>
  (
    await read(
      `select p.status, p.is_active,
              (p.audit_id is not null or exists (
                 select 1 from main.five_s_audits a
                  where a.plan_id = p.id and coalesce(a.is_active, true)
                    and coalesce(a.source, '') <> 'single_finding')) as has_audit
         from main.five_s_audit_plans p where p.id::text = $1`,
      [planId]
    )
  )[0]

type StoredPlan = Awaited<ReturnType<typeof storedPlan>>

const carriesRecord = (row: StoredPlan): boolean =>
  !!row && (FINISHED.has(String(row.status ?? '')) || row.has_audit === true)

export async function anyRecordedPlan(read: Read, planIds: string[]): Promise<boolean> {
  for (const planId of planIds) {
    if (carriesRecord(await storedPlan(read, planId))) return true
  }
  return false
}

/** `body` is the guard's snake_case copy. Saving the flag the plan already has changes nothing. */
export async function deactivatesRecordedPlan(read: Read, planId: string, body: object): Promise<boolean> {
  if (!Object.hasOwn(body, 'is_active') || Reflect.get(body, 'is_active') === true) return false
  const row = await storedPlan(read, planId)
  return carriesRecord(row) && row?.is_active !== false
}

/**
 * Cancelling counts as removing. A completed or rejected plan has its own rule
 * and message for any status change, so only the other states are judged here.
 */
export async function cancelsRecordedPlan(read: Read, planId: string, body: object): Promise<boolean> {
  if (String(Reflect.get(body, 'status') ?? '').trim().toLowerCase() !== 'cancelled') return false
  const row = await storedPlan(read, planId)
  const status = String(row?.status ?? '')
  return carriesRecord(row) && !['completed', 'rejected', 'cancelled'].includes(status)
}
