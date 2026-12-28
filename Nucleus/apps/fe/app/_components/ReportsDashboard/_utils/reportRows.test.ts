import { describe, expect, it } from 'bun:test'
import { type OverdueRow, overdueCutNote, overdueTotal, reportStatusTr } from './reportRows'

const row = (overdue_total: number): OverdueRow => ({
  id: 'a',
  finding_no: 1,
  status: 'open',
  location_name: null,
  finding_type: null,
  action_to_take: null,
  due_date: '2019-02-10',
  overdue_days: 1,
  responsible_name: null,
  overdue_total,
})

describe('overdueTotal', () => {
  it('reads the count taken before the cap', () => {
    expect(overdueTotal([row(520), row(520)])).toBe(520)
    expect(overdueTotal([])).toBe(0)
  })

  it('says so only when the list is cut', () => {
    expect(overdueCutNote([row(1)])).toBeNull()
    expect(overdueCutNote([row(520)])).toContain('520')
  })

  it('prints the statuses as the Excel does', () => {
    expect(reportStatusTr('in_progress')).toBe('Devam Ediyor')
    expect(reportStatusTr('cancelled')).toBe('İptal')
  })
})
