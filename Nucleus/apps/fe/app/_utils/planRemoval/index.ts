/**
 * Who is offered "Sil" on a plan row, and what the confirmation warns about.
 * A plan that was sent, approved, sent back or carries an audit is Merkez
 * Ekip's, Super Admin's and godmin's to delete; the server holds the same line
 * (be-nucleus guards/planRemoval.ts).
 */
export type RemovablePlan = { status?: string | null; audit_id?: string | null; auditId?: string | null }

const FINISHED = new Set(['pending_approval', 'completed', 'rejected'])

const carriesRecord = (plan: RemovablePlan): boolean =>
  FINISHED.has(plan.status ?? '') || !!plan.audit_id || !!plan.auditId

export const mayDeletePlan = (plan: RemovablePlan, isAdmin: boolean): boolean => isAdmin || !carriesRecord(plan)

export function deletePlanWarning(plan: RemovablePlan): string {
  return carriesRecord(plan)
    ? 'Plan kalıcı olarak silinir. Bu planın denetimi ve bulguları raporlardan da çıkar; raporlarda ve Excel’lerde artık sayılmaz.'
    : 'Plan kalıcı olarak silinir. Bu plan için kaydedilmiş bir denetim varsa o da raporlardan çıkar.'
}

/** A period plan goes with every plan under it. */
export function deletePeriodWarning(children: readonly RemovablePlan[]): string {
  const recorded = children.filter(carriesRecord).length
  const start = `Bu dönem planına bağlı ${children.length} denetim planı da kalıcı olarak silinir.`
  return recorded > 0
    ? `${start} Bunların ${recorded} tanesinin denetimi yapılmış; o denetimler ve bulguları raporlardan ve Excel’lerden de çıkar.`
    : `${start} Bu planlar için kaydedilmiş bir denetim varsa o da raporlardan çıkar.`
}

export const RECORDED_PLAN_MESSAGE = 'Denetimi yapılmış bir planı yalnız Merkez Ekip, Super Admin ve godmin silebilir.'
export const RECORDED_CHILD_MESSAGE =
  'Bu dönem planının altında denetimi yapılmış planlar var. Dönem planını yalnız Merkez Ekip, Super Admin ve godmin silebilir; hiçbir plan silinmedi.'
