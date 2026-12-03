import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import type { Row } from '../db'
import { CREATE, type ProvisionDeps, ensureAccount, splitName } from './provision'

type Call = { text: string; params: (string | number | boolean | null | string[])[] }

function fake(options: { existing?: boolean; created?: boolean; fail?: Error }) {
  const writes: Call[] = []
  const deps: ProvisionDeps = {
    read: async () => (options.existing ? [{ id: 'u0' }] : []),
    write: async (text, params = []): Promise<Row[]> => {
      writes.push({ text, params })
      if (options.fail) throw options.fail
      return options.created === false ? [] : [{ id: 'new-id' }]
    },
    hash: async (plain) => `hashed:${plain.length}`,
  }
  return { deps, writes }
}

let info: ReturnType<typeof spyOn>
let warn: ReturnType<typeof spyOn>
beforeEach(() => {
  info = spyOn(console, 'info').mockImplementation(() => undefined)
  warn = spyOn(console, 'warn').mockImplementation(() => undefined)
})
afterEach(() => {
  info.mockRestore()
  warn.mockRestore()
})

describe('ensureAccount', () => {
  test('existing user: nothing is written', async () => {
    const { deps, writes } = fake({ existing: true })
    expect(await ensureAccount({ email: 'A@B.com', name: 'x', defaultRole: '' }, deps)).toBe('exists')
    expect(writes.length).toBe(0)
  })
  test('created without role: lower-cased e-mail, hashed random password, id-only log', async () => {
    const { deps, writes } = fake({})
    expect(await ensureAccount({ email: ' Ali@B.com ', name: 'Ali Veli', defaultRole: '' }, deps)).toBe('created')
    expect(writes[0]?.params).toEqual(['ali@b.com', 'hashed:64', 'Ali', 'Veli', ''])
    expect(info.mock.calls[0]?.[0]).toBe('[kurumsal] kurumsal girişle yeni hesap açıldı: new-id')
    expect(JSON.stringify(info.mock.calls)).not.toContain('ali@b.com')
  })
  test('created with a whitelisted role in canonical spelling', async () => {
    const { deps, writes } = fake({})
    await ensureAccount({ email: 'a@b.com', name: 'A B', defaultRole: 'field manager' }, deps)
    expect(writes[0]?.params[4]).toBe('Field Manager')
  })
  test('role outside the whitelist is ignored', async () => {
    const { deps, writes } = fake({})
    await ensureAccount({ email: 'a@b.com', name: 'A B', defaultRole: 'godmin' }, deps)
    expect(writes[0]?.params[4]).toBe('')
  })
  test('concurrent insert (no row back) ends as exists', async () => {
    const { deps } = fake({ created: false })
    expect(await ensureAccount({ email: 'a@b.com', name: '', defaultRole: '' }, deps)).toBe('exists')
  })
  test('database error is failed and the log carries no address', async () => {
    const { deps } = fake({ fail: new TypeError('duplicate for a@b.com') })
    expect(await ensureAccount({ email: 'a@b.com', name: '', defaultRole: '' }, deps)).toBe('failed')
    expect(warn.mock.calls[0]?.[0]).toBe('[kurumsal] hesap açılamadı: TypeError')
  })
})

describe('splitName', () => {
  test('words, single word and empty name', () => {
    expect(splitName('Ali Veli Yılmaz', 'x@y.z')).toEqual({ first: 'Ali Veli', last: 'Yılmaz' })
    expect(splitName('Ali', 'x@y.z')).toEqual({ first: 'Ali', last: '-' })
    expect(splitName('  ', 'ali.veli@y.z')).toEqual({ first: 'ali.veli', last: '-' })
  })
})

describe('ensureAccount: existing accounts of an External sign-in', () => {
  const withRoles = (isGod: boolean, roles: string[]): ProvisionDeps => ({
    read: async (text) => (text.includes('main.user_roles') ? roles.map((name) => ({ name })) : [{ id: 'u1', is_god: isGod }]),
    write: async () => {
      throw new Error('nothing may be written')
    },
    hash: async () => 'x',
  })
  const input = { email: 'a@b.com', name: '', defaultRole: '' }

  test('no role or an allow-listed role: signed in as is', async () => {
    expect(await ensureAccount(input, withRoles(false, []))).toBe('exists')
    expect(await ensureAccount(input, withRoles(false, ['Auditor', 'field manager']))).toBe('exists')
  })
  test('a staff role or the system flag: privileged', async () => {
    expect(await ensureAccount(input, withRoles(false, ['Auditor', 'Manager']))).toBe('privileged')
    expect(await ensureAccount(input, withRoles(false, ['godmin']))).toBe('privileged')
    expect(await ensureAccount(input, withRoles(true, []))).toBe('privileged')
  })
})

describe('the create statement', () => {
  // Postgres refuses ("inconsistent types deduced for parameter $1") when one placeholder is
  // read as text in a comparison and as varchar in an insert; found against a real database.
  test('every use of the e-mail placeholder is cast to text', () => {
    const uses = CREATE.match(/\$1(::\w+)?/g) ?? []
    expect(uses.length).toBeGreaterThan(1)
    expect(uses.every((use) => use === '$1::text')).toBe(true)
  })
})
