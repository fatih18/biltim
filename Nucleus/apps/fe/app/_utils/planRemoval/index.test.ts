import { describe, expect, it } from 'bun:test'
import { deletePeriodWarning, deletePlanWarning, mayDeletePlan } from './index'

describe('deleting a plan', () => {
  it('offers Müdür only a planned plan with no audit', () => {
    expect(mayDeletePlan({ status: 'planned', audit_id: null }, false)).toBe(true)
    for (const status of ['pending_approval', 'completed', 'rejected']) {
      expect(mayDeletePlan({ status }, false)).toBe(false)
      expect(mayDeletePlan({ status }, true)).toBe(true)
    }
    expect(mayDeletePlan({ status: 'planned', audit_id: 'a1' }, false)).toBe(false)
    expect(mayDeletePlan({ status: 'planned', auditId: 'a1' }, false)).toBe(false)
  })

  it('says the audit leaves the reports', () => {
    for (const status of ['planned', 'completed']) expect(deletePlanWarning({ status })).toContain('raporlardan')
  })

  it('counts the carried-out audits under a period', () => {
    const text = deletePeriodWarning([{ status: 'planned' }, { status: 'completed' }, { status: 'rejected' }])
    expect(text).toContain('bağlı 3 denetim planı')
    expect(text).toContain('2 tanesinin denetimi yapılmış')
    expect(deletePeriodWarning([{ status: 'planned' }])).not.toContain('yapılmış')
  })
})
