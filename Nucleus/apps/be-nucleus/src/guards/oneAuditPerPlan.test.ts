import { describe, expect, it } from 'bun:test'
import type { Row } from '../db'
import { enforceBusinessRules } from './businessRules'
import type { Caller, QueryParam } from './caller'
import { PERIOD_PLAN_MESSAGE, SECOND_AUDIT_MESSAGE } from './oneAuditPerPlan'

const AUDITOR: Caller = { userId: 'u-aud', isGod: false, roles: ['auditor'] }
const FIRST = '0b0b0b0b-1111-4222-8333-444444444444'
const SECOND = '0c0c0c0c-1111-4222-8333-444444444444'

/** A planned plan with one live audit, sent under FIRST. */
const read = async (text: string, params: QueryParam[]): Promise<Row[]> => {
  if (text.includes('from main.five_s_audit_plans p')) return [{ status: 'planned', audit_id: null }]
  if (text.includes('from main.five_s_audits')) return [{ n: params[1] === FIRST ? 0 : 1 }]
  return []
}

const create = (body: object) =>
  enforceBusinessRules({
    request: new Request('http://localhost:1001/fiveSAudits', {
      method: 'POST',
      headers: { cookie: 'nucleus_session_token=s1', 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
    body: undefined,
    read,
    caller: AUDITOR,
  })

it('refuses an audit of a period plan, which has no location', async () => {
  const res = await enforceBusinessRules({
    request: new Request('http://localhost:1001/fiveSAudits', {
      method: 'POST',
      headers: { cookie: 'nucleus_session_token=s1', 'content-type': 'application/json' },
      body: JSON.stringify({ planId: 'p1', clientSubmissionId: FIRST }),
    }),
    body: undefined,
    read: async (text) =>
      text.includes('from main.five_s_audit_plans p') ? [{ status: 'planned', audit_id: null, location_id: null }] : [],
    caller: AUDITOR,
  })
  expect(res?.status).toBe(422)
  expect((await res?.json()).message).toBe(PERIOD_PLAN_MESSAGE)
})

describe('one live audit per plan', () => {
  it('refuses another submission with 409', async () => {
    for (const body of [{ planId: 'p1', clientSubmissionId: SECOND }, { plan_id: 'p1' }]) {
      const res = await create(body)
      expect(res?.status).toBe(409)
      expect((await res?.json()).message).toBe(SECOND_AUDIT_MESSAGE)
    }
  })

  it('lets the same submission through to the unique index, and a single finding’s carrier', async () => {
    expect(await create({ planId: 'p1', clientSubmissionId: FIRST })).toBeUndefined()
    expect(await create({ planId: 'p1', source: 'single_finding' })).toBeUndefined()
  })
})
