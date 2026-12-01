import { describe, expect, test } from 'bun:test'
import { notificationRecordId, notificationTarget, targetAccessFor } from './index'

const ID = '0b9f3c1e-2a4d-4e6f-8a1b-123456789abc'
const ALL = { canStartAudit: true, canSeeFindings: true }

describe('notificationRecordId', () => {
  test('reads the id out of each source prefix', () => {
    for (const prefix of ['plan', 'plan-created', 'plan-completed']) {
      expect(notificationRecordId({ source: `${prefix}:${ID.toUpperCase()}` })).toBe(ID)
    }
  })
  test('falls back to entity_id, else null', () => {
    expect(notificationRecordId({ source: 'x', entity_id: 'abc' })).toBe('abc')
    expect(notificationRecordId({ source: null })).toBeNull()
  })
})

describe('notificationTarget', () => {
  test('plan_created opens the audit of that plan for those who may start it', () => {
    expect(notificationTarget({ type: 'plan_created', source: `plan-created:${ID}` }, ALL)?.href).toBe(
      `/denetim?planId=${ID}`
    )
  })
  test('plan_created sends a field manager to the home page', () => {
    const access = targetAccessFor(['field manager'], false)
    expect(notificationTarget({ type: 'plan_created', source: `plan-created:${ID}` }, access)?.href).toBe('/')
  })
  test('plan types lead to the home page', () => {
    for (const type of ['plan_completed', 'audit_rejected', 'plan_date_changed', 'audit_edited', 'audit_submitted']) {
      expect(notificationTarget({ type, source: `plan:${ID}` }, ALL)?.href).toBe('/')
    }
  })
  test('a finding notice leads to bulgular, unless the account cannot open it', () => {
    expect(notificationTarget({ type: 'single_finding_created' }, ALL)?.href).toBe('/bulgular')
    const auditor = targetAccessFor(['Auditor'], false)
    expect(notificationTarget({ type: 'single_finding_created' }, auditor)).toBeNull()
  })
  test('an unknown type has no button', () => {
    expect(notificationTarget({ type: 'system', source: `plan:${ID}` }, ALL)).toBeNull()
    expect(notificationTarget({}, ALL)).toBeNull()
  })
})

describe('targetAccessFor', () => {
  test('godmin may do both, a dual auditor + field manager sees findings', () => {
    expect(targetAccessFor([], true)).toEqual(ALL)
    expect(targetAccessFor(['auditor', 'field manager'], false)).toEqual({ canStartAudit: true, canSeeFindings: true })
    expect(targetAccessFor(['manager'], false).canStartAudit).toBe(false)
  })
})
