import { describe, expect, test } from 'bun:test'
import { focusNeedsRefetch, focusStep, parseHomeFocus, PLAN_FOCUS_MISSING_TEXT } from './homeFocus'

const ID = '0B9F3C1E-2A4D-4E6F-8A1B-123456789ABC'

describe('parseHomeFocus', () => {
  test('reads the tab and lower-cases the plan id', () => {
    expect(parseHomeFocus(`?tab=approval&planId=${ID}`)).toEqual({ tab: 'approval', planId: ID.toLowerCase() })
  })
  test('ignores an unknown tab and a malformed plan id', () => {
    expect(parseHomeFocus('?tab=all&planId=123')).toEqual({ tab: null, planId: null })
    expect(parseHomeFocus('')).toEqual({ tab: null, planId: null })
  })
  test('a plan id without a tab keeps the current tab', () => {
    expect(parseHomeFocus(`planId=${ID}`).tab).toBeNull()
  })
})

describe('focusStep', () => {
  const base = { planId: 'p', ready: true, found: true, handledKey: null, focusKey: 1 }
  test('no plan in the address clears the highlight', () => {
    expect(focusStep({ ...base, planId: null })).toBe('clear')
  })
  test('waits until the list of the tab has loaded', () => {
    expect(focusStep({ ...base, ready: false })).toBe('wait')
  })
  test('scrolls to a plan on the list, once per address', () => {
    expect(focusStep(base)).toBe('scroll')
    expect(focusStep({ ...base, handledKey: 1 })).toBe('done')
    expect(focusStep({ ...base, handledKey: 1, focusKey: 2 })).toBe('scroll')
  })
  test('says so when the plan is not on the list', () => {
    expect(focusStep({ ...base, found: false })).toBe('missing')
  })
})

describe('focusNeedsRefetch', () => {
  const id = '0b9f3c1e-2a4d-4e6f-8a1b-123456789abc'
  test('skips the extra read while the first load is pending', () => {
    expect(focusNeedsRefetch({ planId: id, sameTab: true, firstLoadSettled: false })).toBe(false)
  })
  test('reads again once the list was loaded, on the same tab, for a plan', () => {
    expect(focusNeedsRefetch({ planId: id, sameTab: true, firstLoadSettled: true })).toBe(true)
    expect(focusNeedsRefetch({ planId: null, sameTab: true, firstLoadSettled: true })).toBe(false)
    expect(focusNeedsRefetch({ planId: id, sameTab: false, firstLoadSettled: true })).toBe(false)
  })
})

describe('PLAN_FOCUS_MISSING_TEXT', () => {
  test('does not claim the plan is beyond the first 50 records', () => {
    expect(PLAN_FOCUS_MISSING_TEXT).toBe(
      'Bu plan bu sekmede görünmüyor (durumu değişmiş ya da ilk 50 kaydın dışında olabilir).',
    )
  })
})
