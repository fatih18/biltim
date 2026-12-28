import { describe, expect, it } from 'bun:test'
import { summaryTotals } from './summaryTotals'

const empty = { departmentSummary: [], scoreTrend: [], overdueActions: [], mapHeat: [] }

describe('summaryTotals', () => {
  it('is empty without data', () => {
    expect(summaryTotals(empty)).toMatchObject({ overdue: 0, lastAvg: '-', avgCloseDays: null })
  })

  it('takes the full overdue count, not the length of the cut list', () => {
    const row = { id: 'a', finding_no: 1, status: 'open', location_name: null, finding_type: null }
    const overdue = { ...row, action_to_take: null, due_date: '', overdue_days: 1, responsible_name: null }
    expect(summaryTotals({ ...empty, overdueActions: [{ ...overdue, overdue_total: 505 }] }).overdue).toBe(505)
  })
})
