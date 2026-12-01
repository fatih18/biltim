import { describe, expect, it } from 'bun:test'
import type { Row, Sql } from '../db'
import { GRANT_SQL, KEY_USER_LOCK_SQL, REVOKE_SQL } from '../keyUsers'
import { LAST_KEY_ACCOUNT_MESSAGE } from './accountRails'
import { type RoleChange, changeUserRole } from './userRoleChange'

type Call = { text: string; params: unknown[] }

/** A transaction that records its statements and rolls back (throws away `committed`) when the work throws. */
function fakeTx(answer: (text: string) => Row[] | Error = () => []) {
  const calls: Call[] = []
  const state = { committed: false, rolledBack: false }
  const tx = async <T>(work: (sql: Sql) => Promise<T>): Promise<T> => {
    const sql: Sql = async (text, params = []) => {
      calls.push({ text, params })
      const out = answer(text)
      if (out instanceof Error) throw out
      return out
    }
    try {
      const result = await work(sql)
      state.committed = true
      return result
    } catch (error) {
      state.rolledBack = true
      throw error
    }
  }
  return { tx, calls, state }
}

const change = (over: Partial<RoleChange> = {}): RoleChange => ({
  userId: 'u1',
  roleId: 'r1',
  roleName: 'Content Manager Core Team',
  assigned: true,
  actorId: 'admin',
  targetIsKey: false,
  ...over,
})

describe('changeUserRole', () => {
  it('writes the role row and the derived godmin pass in one transaction, lock first', async () => {
    const { tx, calls, state } = fakeTx((text) => (text === GRANT_SQL ? [{ user_id: 'u1' }] : []))
    const result = await changeUserRole(change(), tx)
    expect(result.refusal).toBeNull()
    expect(result.sync?.granted).toEqual(['u1'])
    expect(calls[0]?.text).toBe(KEY_USER_LOCK_SQL)
    expect(calls[1]?.text).toContain('insert into main.user_roles')
    expect(calls[1]?.params).toEqual(['u1', 'r1', 'admin'])
    expect(calls.map((c) => c.text)).toContain(GRANT_SQL)
    expect(calls.map((c) => c.text)).toContain(REVOKE_SQL)
    expect(state).toEqual({ committed: true, rolledBack: false })
  })

  it('rolls back and rejects when the sync fails, so a revoked Merkez Ekip never keeps the derived godmin', async () => {
    const { tx, state } = fakeTx((text) => {
      if (text === REVOKE_SQL) return new Error('sync down')
      return text.includes('from main.users u') ? [{ '?column?': 1 }] : []
    })
    await expect(changeUserRole(change({ assigned: false, targetIsKey: true }), tx)).rejects.toThrow('sync down')
    expect(state).toEqual({ committed: false, rolledBack: true })
  })

  it('refuses taking Merkez Ekip from the last key account and writes nothing', async () => {
    const { tx, calls } = fakeTx(() => [])
    const result = await changeUserRole(change({ assigned: false, targetIsKey: true }), tx)
    expect(result).toEqual({ refusal: LAST_KEY_ACCOUNT_MESSAGE, sync: null })
    expect(calls.some((c) => c.text.startsWith('delete from main.user_roles'))).toBe(false)
  })

  it('deletes the row and syncs when another key account remains', async () => {
    const { tx, calls } = fakeTx((text) => (text.includes('from main.users u') ? [{ '?column?': 1 }] : []))
    const result = await changeUserRole(change({ assigned: false, targetIsKey: true }), tx)
    expect(result.refusal).toBeNull()
    expect(calls.some((c) => c.text.startsWith('delete from main.user_roles'))).toBe(true)
    expect(calls.map((c) => c.text)).toContain(REVOKE_SQL)
  })

  it('an ordinary role touches no lock and no derived grant', async () => {
    const { tx, calls } = fakeTx()
    const result = await changeUserRole(change({ roleName: 'Auditor', assigned: false, targetIsKey: true }), tx)
    expect(result).toEqual({ refusal: null, sync: null })
    expect(calls).toHaveLength(1)
    expect(calls[0]?.text).toContain('delete from main.user_roles')
  })
})

describe('setUserRole wiring', () => {
  it('uses the transactional change, answers 500 in Turkish on failure and signs out after it', async () => {
    const source = await Bun.file(new URL('./biltim.ts', import.meta.url)).text()
    const handler = source.slice(source.indexOf("path: '/users/roles'"))
    expect(handler).toContain('await changeUserRole(')
    expect(handler).not.toContain('syncKeyUsersSafely')
    expect(handler).toContain("fail(ctx, 500, 'Rol değişikliği kaydedilemedi")
    expect(handler.indexOf('await changeUserRole(')).toBeLessThan(handler.indexOf('await signOut(target.id)'))
  })
})
