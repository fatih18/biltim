import { describe, expect, it } from 'bun:test'
import { isReservedRoleName, normalRoleName, takesReservedName } from './roleNameRule'

describe('normalRoleName / isReservedRoleName', () => {
  it('trims and lower-cases, the same as SQL lower(trim(name))', () => {
    expect(normalRoleName('  GodMin\t')).toBe('godmin')
    expect(normalRoleName(null)).toBe('')
  })
  it('knows the six system names and nothing close', () => {
    for (const name of ['godmin', 'Super Admin', ' CONTENT MANAGER CORE TEAM', 'manager', 'Field Manager', 'AUDITOR ']) {
      expect(isReservedRoleName(name)).toBe(true)
    }
    for (const name of ['', 'god min', 'managers', 'auditor 2', 'Visitor']) expect(isReservedRoleName(name)).toBe(false)
  })
})

describe('takesReservedName', () => {
  const names = new Map([['a', 'auditor'], ['v', 'visitor']])
  it('refuses every create with a reserved name', () => {
    expect(takesReservedName({ method: 'POST', ids: [], fields: [{ name: 'Manager' }], bulk: false }, names)).toBe(true)
    expect(takesReservedName({ method: 'POST', ids: [], fields: [{ name: 'x' }, { name: 'GODMIN' }], bulk: true }, names)).toBe(true)
    expect(takesReservedName({ method: 'POST', ids: [], fields: [{ name: 'x' }], bulk: false }, names)).toBe(false)
  })
  it('refuses a rename to a reserved name unless it is the role own name', () => {
    expect(takesReservedName({ method: 'PATCH', ids: ['v'], fields: [{ name: 'auditor' }], bulk: false }, names)).toBe(true)
    expect(takesReservedName({ method: 'PATCH', ids: ['a'], fields: [{ name: ' Auditor ' }], bulk: false }, names)).toBe(false)
    expect(takesReservedName({ method: 'PUT', ids: ['v', 'a'], fields: [{ name: 'ok' }, { name: 'manager' }], bulk: true }, names)).toBe(true)
  })
  it('ignores writes without a name', () => {
    expect(takesReservedName({ method: 'PUT', ids: ['v'], fields: [{ alias: 'x' }], bulk: false }, names)).toBe(false)
  })
})
