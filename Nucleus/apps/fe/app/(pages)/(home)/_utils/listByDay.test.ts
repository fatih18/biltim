import { describe, expect, it } from 'bun:test'
import { dayKey, doneDayOf, listByDay, type PlannedAudit } from './listByDay'

const plan = (id: string, plannedDate: string, auditId: string | null = null): PlannedAudit => ({
  id,
  planned_date: plannedDate,
  audit_id: auditId,
})

/** `id@day` per entry, so a whole order reads as one array. */
const shape = (entries: ReturnType<typeof listByDay<PlannedAudit>>) => entries.map((e) => `${e.plan.id}@${e.day}`)

describe('dayKey', () => {
  it('reads the day of a date and of a timestamp without moving it', () => {
    expect(dayKey('2026-10-02')).toBe('2026-10-02')
    expect(dayKey('2026-10-02T00:00:00.000Z')).toBe('2026-10-02')
    expect(dayKey('2026-10-02 21:00:00')).toBe('2026-10-02')
  })

  it('is empty for what is not a day', () => {
    expect(dayKey('')).toBe('')
    expect(dayKey(null)).toBe('')
    expect(dayKey(undefined)).toBe('')
    expect(dayKey('02.10.2026')).toBe('')
  })
})

describe('doneDayOf', () => {
  it('is empty for a plan with no audit, or an audit whose day was not read', () => {
    expect(doneDayOf(plan('p', '2026-10-08'), { a: '2026-10-02' })).toBe('')
    expect(doneDayOf(plan('p', '2026-10-08', 'a'), {})).toBe('')
  })

  it("reads the audit day of the plan's audit", () => {
    expect(doneDayOf(plan('p', '2026-10-08', 'a'), { a: '2026-10-02T00:00:00.000Z' })).toBe('2026-10-02')
  })
})

describe('listByDay', () => {
  it('has one entry per plan, never a repeat', () => {
    const plans = [plan('late', '2026-10-12'), plan('moved', '2026-10-08', 'x'), plan('early', '2026-10-01')]
    expect(listByDay(plans, { x: '2026-10-02' }, 'desc')).toHaveLength(3)
  })

  it('shows the planned day when the audit is not done, or done on its planned day', () => {
    const plans = [plan('a', '2026-10-09', 'x'), plan('b', '2026-10-08')]
    const entries = listByDay(plans, { x: '2026-10-09' }, 'desc')
    expect(shape(entries)).toEqual(['a@2026-10-09', 'b@2026-10-08'])
    expect(entries.every((e) => e.plannedDay === null)).toBe(true)
  })

  it('shows the done day, with the planned day as a note (planned 08.10, done 02.10)', () => {
    const plans = [plan('late', '2026-10-12'), plan('moved', '2026-10-08', 'x'), plan('early', '2026-10-01')]
    const entries = listByDay(plans, { x: '2026-10-02' }, 'desc')
    expect(shape(entries)).toEqual(['late@2026-10-12', 'moved@2026-10-02', 'early@2026-10-01'])
    expect(entries[1]).toMatchObject({ day: '2026-10-02', plannedDay: '2026-10-08' })
  })

  it('sorts by the day shown, ascending too', () => {
    const plans = [plan('a', '2026-10-01'), plan('moved', '2026-10-08', 'x'), plan('b', '2026-10-05')]
    expect(shape(listByDay(plans, { x: '2026-10-03' }, 'asc'))).toEqual([
      'a@2026-10-01',
      'moved@2026-10-03',
      'b@2026-10-05',
    ])
  })

  it('puts a moved plan after everything when its day lies beyond the list', () => {
    const plans = [plan('moved', '2026-10-01', 'x'), plan('b', '2026-10-05')]
    expect(shape(listByDay(plans, { x: '2026-10-20' }, 'asc'))).toEqual(['b@2026-10-05', 'moved@2026-10-20'])
  })

  it('keeps several plans done on one day in the server order', () => {
    const plans = [plan('m1', '2026-10-08', 'x'), plan('m2', '2026-10-09', 'y')]
    expect(shape(listByDay(plans, { x: '2026-10-02', y: '2026-10-02' }, 'desc'))).toEqual([
      'm1@2026-10-02',
      'm2@2026-10-02',
    ])
  })

  it('has no planned-day note for a plan whose planned day is not readable', () => {
    const entries = listByDay([plan('p', '', 'x')], { x: '2026-10-02' }, 'desc')
    expect(entries[0]).toMatchObject({ day: '2026-10-02', plannedDay: null })
  })
})
