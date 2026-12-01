import { describe, expect, it } from 'bun:test'
import type { Row } from '../db'
import {
  guardLastKeyAccount,
  LAST_KEY_ACCOUNT_MESSAGE,
  otherKeyAccountRemains,
  syncKeyUsersSafely,
} from './accountRails'

type Call = { text: string; params: unknown[] }

/** A fake sql: records every call and answers with `rows`. */
function fakeSql(rows: Row[]) {
  const calls: Call[] = []
  const sql = async (text: string, params: unknown[] = []): Promise<Row[]> => {
    calls.push({ text, params })
    return rows
  }
  return { sql, calls }
}

describe('otherKeyAccountRemains', () => {
  it('is true when another usable key account exists, false when none does', async () => {
    expect(await otherKeyAccountRemains(fakeSql([{ '?column?': 1 }]).sql, 'u-1')).toBe(true)
    expect(await otherKeyAccountRemains(fakeSql([]).sql, 'u-1')).toBe(false)
  })

  it('excludes the given id and asks for usable key accounts only', async () => {
    const { sql, calls } = fakeSql([])
    await otherKeyAccountRemains(sql, 'u-1')
    expect(calls).toHaveLength(1)
    expect(calls[0]?.params).toEqual(['u-1'])
    const text = calls[0]?.text ?? ''
    expect(text).toContain('u.id::text <> $1')
    expect(text).toContain('coalesce(u.is_active, true)')
    expect(text).toContain('u.is_locked is not true')
    expect(text).toContain('u.locked_until is null or u.locked_until < now()')
    expect(text).toContain('u.is_god is true')
    expect(text).toContain('coalesce(ur.is_active, true)')
    expect(text).toContain("lower(trim(r.name)) in ('content manager core team', 'godmin')")
  })
})

describe('guardLastKeyAccount', () => {
  it('refuses with the 409 text and writes nothing when no other key account remains', async () => {
    const { sql } = fakeSql([])
    let written = false
    const refusal = await guardLastKeyAccount(sql, { id: 'u-1', isKey: true }, async () => {
      written = true
    })
    expect(refusal).toBe(LAST_KEY_ACCOUNT_MESSAGE)
    expect(written).toBe(false)
  })

  it('writes when another usable key account remains', async () => {
    const { sql } = fakeSql([{ '?column?': 1 }])
    let written = false
    const refusal = await guardLastKeyAccount(sql, { id: 'u-1', isKey: true }, async () => {
      written = true
    })
    expect(refusal).toBeNull()
    expect(written).toBe(true)
  })

  it('lets a non-key target through without asking', async () => {
    const { sql, calls } = fakeSql([])
    let written = false
    const refusal = await guardLastKeyAccount(sql, { id: 'u-2', isKey: false }, async () => {
      written = true
    })
    expect(refusal).toBeNull()
    expect(written).toBe(true)
    expect(calls).toHaveLength(0)
  })
})

describe('syncKeyUsersSafely', () => {
  it('returns the sync result, or null when the sync fails', async () => {
    const result = { adopted: [], granted: ['u-1'], revoked: [] }
    expect(await syncKeyUsersSafely(async () => result)).toEqual(result)
    const original = console.error
    console.error = () => undefined
    try {
      expect(
        await syncKeyUsersSafely(async () => {
          throw new Error('db down')
        })
      ).toBeNull()
    } finally {
      console.error = original
    }
  })
})
