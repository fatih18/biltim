import { describe, expect, it } from 'bun:test'
import type { QueryParam } from './guards/caller'
import type { Row, Sql } from './db'
import {
  ADOPT_SQL,
  DERIVED_MARK,
  GRANT_SQL,
  KEY_USER_LOCK_SQL,
  REVOKE_SQL,
  SESSIONS_SQL,
  keyUserSyncLog,
  syncKeyUsers,
  syncKeyUsersIn,
} from './keyUsers'

type Call = { text: string; params: QueryParam[] }

/** A transaction whose statements are recorded and answered from `answers` (by statement text). */
function fakeTx(answers: Record<string, Row[]> = {}) {
  const calls: Call[] = []
  const sql: Sql = async (text, params = []) => {
    calls.push({ text, params })
    return answers[text] ?? []
  }
  const tx = async <T>(work: (run: Sql) => Promise<T>): Promise<T> => work(sql)
  return { tx, calls }
}

const rows = (...ids: string[]): Row[] => ids.map((user_id) => ({ user_id }))

describe('syncKeyUsers', () => {
  it('takes the lock first, then grants and revokes; adoption is boot-only', async () => {
    const { tx, calls } = fakeTx()
    await syncKeyUsers(tx)
    expect(calls.map((c) => c.text)).toEqual([KEY_USER_LOCK_SQL, GRANT_SQL, REVOKE_SQL])
  })

  it('adopts first when asked to (boot)', async () => {
    const { tx, calls } = fakeTx()
    await syncKeyUsers(tx, { adopt: true })
    expect(calls.map((c) => c.text)).toEqual([KEY_USER_LOCK_SQL, ADOPT_SQL, GRANT_SQL, REVOKE_SQL])
  })

  it('runs inside a transaction the caller holds and never opens one itself', async () => {
    const { calls } = fakeTx({ [GRANT_SQL]: rows('u1') })
    const sql: Sql = async (text, params = []) => {
      calls.push({ text, params })
      return text === GRANT_SQL ? rows('u1') : []
    }
    const result = await syncKeyUsersIn(sql)
    expect(result.granted).toEqual(['u1'])
    expect(calls.some((c) => c.text === SESSIONS_SQL)).toBe(true)
  })

  it('signs out the granted and the revoked, never the adopted', async () => {
    const { tx, calls } = fakeTx({
      [ADOPT_SQL]: rows('adopted-1'),
      [GRANT_SQL]: rows('granted-1', 'both'),
      [REVOKE_SQL]: rows('revoked-1', 'both'),
    })
    const result = await syncKeyUsers(tx, { adopt: true })
    expect(result).toEqual({ adopted: ['adopted-1'], granted: ['granted-1', 'both'], revoked: ['revoked-1', 'both'] })
    const sessions = calls.filter((c) => c.text === SESSIONS_SQL)
    expect(sessions).toHaveLength(1)
    expect(sessions[0]?.params).toEqual([['granted-1', 'both', 'revoked-1']])
  })

  it('deletes no session for an adoption alone', async () => {
    const { tx, calls } = fakeTx({ [ADOPT_SQL]: rows('adopted-1') })
    await syncKeyUsers(tx, { adopt: true })
    expect(calls.some((c) => c.text === SESSIONS_SQL)).toBe(false)
  })

  it('answers empty and logs nothing when there is nothing to do', async () => {
    const { tx, calls } = fakeTx()
    const result = await syncKeyUsers(tx)
    expect(result).toEqual({ adopted: [], granted: [], revoked: [] })
    expect(calls.some((c) => c.text === SESSIONS_SQL)).toBe(false)
    expect(keyUserSyncLog(result)).toBeNull()
  })

  it('lets a failing statement reject the pass (the transaction rolls back)', async () => {
    const tx = async <T>(work: (run: Sql) => Promise<T>): Promise<T> =>
      work(async (text) => {
        if (text === GRANT_SQL) throw new Error('boom')
        return []
      })
    await expect(syncKeyUsers(tx)).rejects.toThrow('boom')
  })
})

describe('the statements', () => {
  const all = [ADOPT_SQL, GRANT_SQL, REVOKE_SQL]

  it('never write users.is_god and always leave the system account alone', () => {
    for (const text of all) {
      expect(text).not.toMatch(/update\s+main\.users/i)
      expect(text).not.toMatch(/is_god\s*=/i)
      expect(text).toContain('u.is_god is not true')
    }
  })

  it('marks a derived row with the fixed sentinel and recognises only that', () => {
    expect(DERIVED_MARK).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
    expect(DERIVED_MARK).not.toBe('00000000-0000-0000-0000-000000000000')
    expect(GRANT_SQL).toContain(`'${DERIVED_MARK}'::uuid from key_users k`)
    expect(REVOKE_SQL).toContain(`ur.created_by = '${DERIVED_MARK}'::uuid`)
    expect(ADOPT_SQL).toContain(`g.created_by is distinct from '${DERIVED_MARK}'::uuid`)
  })

  it('remarks a row only in the two Merkez Ekip owned paths (adopt, reactivate), never in revoke', () => {
    const remark = `created_by = '${DERIVED_MARK}'::uuid`
    expect(ADOPT_SQL).toContain(`update main.user_roles ur set ${remark}`)
    expect(ADOPT_SQL).toContain('ur.role_id = l.godmin_role_id')
    expect(ADOPT_SQL).toContain('gr.id as godmin_role_id')
    expect(GRANT_SQL).toContain(`set is_active = true, ${remark}`)
    expect(GRANT_SQL).toContain('ur.is_active = false')
    expect(REVOKE_SQL).not.toMatch(/\bset\b/i)
    for (const text of all) expect(text).not.toMatch(/created_by\s*=\s*(ur|g|l)\./i)
    expect(REVOKE_SQL).toContain('ur.created_by =')
  })

  it('adopt remarks only the godmin row of a user the pass turns into a Merkez Ekip user', () => {
    const remarked = ADOPT_SQL.slice(ADOPT_SQL.indexOf('remarked as'), ADOPT_SQL.indexOf('reactivated as'))
    expect(remarked).toContain('from legacy l')
    expect(remarked).toContain('ur.user_id = l.user_id')
    expect(ADOPT_SQL).toContain('not exists (select 1 from main.user_roles kur')
    expect(ADOPT_SQL).toContain('u.is_god is not true')
  })

  it('the adopted then derived row is deleted when Merkez Ekip goes: remark and revoke share the sentinel', () => {
    const marker = `'${DERIVED_MARK}'::uuid`
    expect(ADOPT_SQL).toContain(`set created_by = ${marker}`)
    expect(REVOKE_SQL).toContain(`ur.created_by = ${marker}`)
    expect(REVOKE_SQL).toContain('not exists (')
    expect(REVOKE_SQL).toContain('coalesce(kur.is_active, true)')
  })

  it('treat a NULL is_active as active in every Merkez Ekip and godmin check', () => {
    for (const text of all) expect(text.replace(/set is_active = true/g, '')).not.toMatch(/is_active\s*=\s*true/i)
    expect(ADOPT_SQL).toContain('coalesce(g.is_active, true)')
    expect(GRANT_SQL).not.toMatch(/is_active\s*=\s*null/i)
  })

  it('match the roles by name and read only active Merkez Ekip rows', () => {
    for (const text of all) {
      expect(text).toContain("lower(trim(krole.name)) = 'content manager core team'")
      expect(text).toContain('coalesce(kur.is_active, true)')
      expect(text).not.toMatch(/(gr|r).names*=/)
    }
    expect(ADOPT_SQL).toContain("lower(trim(gr.name)) = 'godmin'")
    expect(GRANT_SQL).toContain("lower(trim(name)) = 'godmin'")
    expect(REVOKE_SQL).toContain("lower(trim(gr.name)) = 'godmin'")
  })

  it('adopt only active hand-given godmin rows, grant by re-activating, revoke by deleting', () => {
    expect(ADOPT_SQL).toContain('coalesce(g.is_active, true)')
    expect(ADOPT_SQL).toContain('not exists (select 1 from main.user_roles kur')
    expect(GRANT_SQL).toContain('ur.is_active = false')
    expect(REVOKE_SQL).toMatch(/^delete from main\.user_roles/)
    expect(SESSIONS_SQL).toContain('delete from main.user_sessions')
  })
})

describe('keyUserSyncLog', () => {
  it('is one Turkish line with the counts and the ids', () => {
    const line = keyUserSyncLog({ adopted: ['a'], granted: ['b', 'c'], revoked: [] })
    expect(line).toBe('[anahtar kullanici] devralınan 1 (a); godmin rolü verilen 2 (b, c); godmin rolü alınan 0')
    expect(line).not.toContain('\n')
  })
})
