import { describe, expect, test } from 'bun:test'
import { notificationKind, notificationRecordId, notificationTarget, targetAccessFor } from './index'

const ID = '0b9f3c1e-2a4d-4e6f-8a1b-123456789abc'
const ALL = { opensAuditDirectly: false, canSeeFindings: true }
const auditorOnly = targetAccessFor(['Auditor'], false)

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
  test('plan_created opens the audit form only for an auditor-only account', () => {
    expect(notificationTarget({ type: 'plan_created', source: `plan-created:${ID}` }, auditorOnly)).toEqual({
      href: `/denetim?planId=${ID}`,
      label: 'Denetimi aç',
    })
  })
  test('plan_created shows the plan on the home page for everyone else', () => {
    const item = { type: 'plan_created', source: `plan-created:${ID}` }
    for (const roles of [['field manager'], ['content manager core team'], ['auditor', 'field manager'], ['manager']]) {
      expect(notificationTarget(item, targetAccessFor(roles, false))).toEqual({
        href: `/?tab=upcoming&planId=${ID}`,
        label: 'Ana sayfada göster',
      })
    }
    expect(notificationTarget(item, targetAccessFor(['auditor'], true))?.href).toBe(`/?tab=upcoming&planId=${ID}`)
  })
  test('plan_created without a plan id still opens the upcoming tab', () => {
    expect(notificationTarget({ type: 'plan_created' }, auditorOnly)?.href).toBe('/?tab=upcoming')
  })
  test('each plan event leads to the tab its plan sits on, with the plan id', () => {
    const expected: Record<string, [string, string]> = {
      audit_submitted: ['approval', 'Onay bekleyenlerde göster'],
      audit_edited: ['approval', 'Onay bekleyenlerde göster'],
      plan_completed: ['completed', 'Tamamlananlarda göster'],
      audit_rejected: ['upcoming', 'Planlarda göster'],
      plan_date_changed: ['upcoming', 'Planlarda göster'],
    }
    for (const [type, [tab, label]] of Object.entries(expected)) {
      expect(notificationTarget({ type, entity_id: ID }, ALL)).toEqual({
        href: `/?tab=${tab}&planId=${ID}`,
        label,
      })
    }
  })
  test('a finding notice leads to bulgular, unless the account cannot open it', () => {
    expect(notificationTarget({ type: 'single_finding_created' }, ALL)?.href).toBe('/bulgular')
    expect(notificationTarget({ type: 'single_finding_created' }, auditorOnly)).toBeNull()
  })
  test('an unknown type has no button', () => {
    expect(notificationTarget({ type: 'system', source: `baska:${ID}` }, ALL)).toBeNull()
    expect(notificationTarget({ type: 'system', source: `planlama:${ID}` }, ALL)).toBeNull()
    expect(notificationTarget({}, ALL)).toBeNull()
  })
})

describe('what the API really answers: type is always "system"', () => {
  const sources: Array<[source: string, kind: string, href: string]> = [
    [`plan-created:${ID}`, 'plan_created', `/?tab=upcoming&planId=${ID}`],
    [`plan-completed:${ID}`, 'plan_completed', `/?tab=completed&planId=${ID}`],
    [`plan-date-20261230-1798458222:${ID}`, 'plan_date_changed', `/?tab=upcoming&planId=${ID}`],
    [`audit-submitted-1798458222:${ID}`, 'audit_submitted', `/?tab=approval&planId=${ID}`],
    [`audit-edited-1798458222:${ID}`, 'audit_edited', `/?tab=approval&planId=${ID}`],
    [`single-finding:${ID}`, 'single_finding_created', '/bulgular'],
    [`plan:${ID}`, 'audit_rejected', `/?tab=upcoming&planId=${ID}`],
  ]
  for (const [source, kind, href] of sources) {
    test(`${kind} is read from its source`, () => {
      expect(notificationKind({ type: 'system', source })).toBe(kind)
      expect(notificationTarget({ type: 'system', source }, ALL)?.href).toBe(href)
    })
  }
})

describe('targetAccessFor', () => {
  test('godmin, a dual auditor + field manager and a manager are not auditor-only', () => {
    expect(targetAccessFor([], true)).toEqual(ALL)
    expect(targetAccessFor(['auditor', 'field manager'], false)).toEqual(ALL)
    expect(targetAccessFor(['manager'], false)).toEqual(ALL)
  })
  test('an auditor-only account opens audits directly and cannot see findings', () => {
    expect(auditorOnly).toEqual({ opensAuditDirectly: true, canSeeFindings: false })
    expect(targetAccessFor(['denetçi'], false).opensAuditDirectly).toBe(true)
  })
})

describe("opening the same notification twice", () => {
  test("adds a per-click marker to home addresses only, which the home page ignores", async () => {
    const { withOpenNonce } = await import("./index");
    const { parseHomeFocus } = await import("@/app/(pages)/(home)/_utils/homeFocus");
    const href = "/?tab=approval&planId=0b5d3b2e-6f1a-4c3e-9d2a-1f2e3d4c5b6a";
    expect(withOpenNonce(href, 1)).not.toBe(withOpenNonce(href, 2));
    expect(parseHomeFocus(withOpenNonce(href, 7).slice(2))).toEqual(parseHomeFocus(href.slice(2)));
    expect(withOpenNonce("/bulgular", 3)).toBe("/bulgular");
  });
});

describe('targetAccessFor and Merkez Ekip', () => {
  test('an auditor who also holds the exact Merkez Ekip role is not auditor-only', () => {
    expect(targetAccessFor(['Auditor', ' Content Manager Core Team '], false).opensAuditDirectly).toBe(false)
  })

  test('a look-alike role name does not lift the auditor-only limit', () => {
    expect(targetAccessFor(['Auditor', 'Core Team Helper'], false).opensAuditDirectly).toBe(true)
  })
})
