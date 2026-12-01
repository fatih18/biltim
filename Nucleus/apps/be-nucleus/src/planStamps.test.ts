import { describe, expect, it } from 'bun:test'
import { PLAN_STAMP_STATEMENTS, applyPlanStamps, installPlanStamps } from './planStamps'

describe('plan event stamps', () => {
  it('installs the function and the trigger, one statement each, after the lock timeout', async () => {
    const seen: string[] = []
    await installPlanStamps(async (text) => {
      seen.push(text)
      return []
    })
    expect(seen[0]).toContain('lock_timeout')
    expect(seen.slice(1)).toEqual([...PLAN_STAMP_STATEMENTS])
  })

  it('stamps status and date changes only when they really change, in UTC', () => {
    const fn = PLAN_STAMP_STATEMENTS[0] ?? ''
    expect(fn).toContain('new.status is distinct from old.status')
    expect(fn).toContain('old.planned_date is not null')
    expect(fn).toContain("now() at time zone 'utc'")
    expect(PLAN_STAMP_STATEMENTS[2]).toContain('before update of status, planned_date')
  })

  it('turns a failed install into one log line', async () => {
    const lines: string[] = []
    const ok = await applyPlanStamps(async () => { throw new Error('lock timeout') }, { error: (line) => void lines.push(line) })
    expect(ok).toBe(false)
    expect(lines).toHaveLength(1)
    expect(lines[0]).toContain('lock timeout')
    expect(await applyPlanStamps(async () => undefined)).toBe(true)
  })
})
