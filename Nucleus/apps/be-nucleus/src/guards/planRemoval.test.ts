import { describe, expect, it } from 'bun:test'
import type { Row } from '../db'
import { enforceBusinessRules } from './businessRules'
import type { Caller } from './caller'
import { FINISHED_PLAN_MESSAGE } from './planRemoval'

const MANAGER: Caller = { userId: 'u-mgr', isGod: false, roles: ['manager'] }
const KEY_ROLES: Caller[] = [
  { userId: 'u-god', isGod: true, roles: ['godmin'] },
  { userId: 'u-ce', isGod: false, roles: ['content manager core team'] },
  { userId: 'u-sa', isGod: false, roles: ['super admin'] },
]
const FINISHED = ['pending_approval', 'completed', 'rejected']

const plan = (status: string, hasAudit = false) => async (text: string): Promise<Row[]> =>
  text.includes('from main.five_s_audit_plans') ? [{ status, is_active: true, has_audit: hasAudit, assigned_team_id: 't1' }] : []

const send = (
  method: string,
  status: string,
  caller: Caller,
  body?: object,
  path = '/fiveSAuditPlans/p1',
  hasAudit = false
) =>
  enforceBusinessRules({
    request: new Request(`http://localhost:1001${path}`, {
      method,
      headers: { cookie: 'nucleus_session_token=s1', 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    }),
    body: undefined,
    read: plan(status, hasAudit),
    caller,
  })

async function refused(res: Response | undefined) {
  expect(res?.status).toBe(403)
  expect((await res?.json()).message).toBe(FINISHED_PLAN_MESSAGE)
}

describe('removing a finished plan', () => {
  it('is refused to Müdür: delete, bulk delete and both spellings of is_active', async () => {
    for (const status of FINISHED) {
      await refused(await send('DELETE', status, MANAGER))
      await refused(await send('DELETE', status, MANAGER, ['p1'], '/fiveSAuditPlans/bulk'))
      for (const method of ['PUT', 'PATCH']) {
        await refused(await send(method, status, MANAGER, { isActive: false }))
        await refused(await send(method, status, MANAGER, { is_active: 'false' }))
      }
    }
  })

  it('is refused to Müdür as a cancellation of a sent audit', async () => {
    await refused(await send('PATCH', 'pending_approval', MANAGER, { status: 'cancelled' }))
  })

  it('is refused to Müdür after a detour through planning, while an audit is recorded', async () => {
    const path = '/fiveSAuditPlans/p1'
    await refused(await send('DELETE', 'planned', MANAGER, undefined, path, true))
    await refused(await send('PATCH', 'planned', MANAGER, { isActive: false }, path, true))
    await refused(await send('PATCH', 'planned', MANAGER, { status: 'cancelled' }, path, true))
  })

  it('stays open to Merkez Ekip, Super Admin and the godmin', async () => {
    for (const caller of KEY_ROLES) {
      for (const status of FINISHED) {
        expect(await send('DELETE', status, caller)).toBeUndefined()
        expect(await send('PATCH', status, caller, { isActive: false })).toBeUndefined()
      }
    }
  })

  it('leaves Müdür a planned plan, and saving the flag unchanged', async () => {
    expect(await send('DELETE', 'planned', MANAGER)).toBeUndefined()
    expect(await send('PATCH', 'planned', MANAGER, { isActive: false })).toBeUndefined()
    expect(await send('PATCH', 'completed', MANAGER, { isActive: true })).toBeUndefined()
  })
})
