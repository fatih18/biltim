import { describe, expect, test } from 'bun:test'
import { type Ranked, highestRank, mayAssignRole, mayTarget, roleRank } from './accountRank'

const who = (roles: string[], flags: Partial<Ranked> = {}): Ranked => ({
  isGod: false,
  isSystem: false,
  roles,
  ...flags,
})
const SYSTEM = who([], { isGod: true, isSystem: true })
const MERKEZ = who(['Content Manager Core Team'], { isGod: true })
const SUPER = who(['Super Admin'])
const MANAGER = who(['Manager'])

describe('roleRank', () => {
  test('godmin and Merkez Ekip share the top rank, Super Admin is below, others 0', () => {
    expect(roleRank('godmin')).toBe(3)
    expect(roleRank(' Content   Manager Core Team ')).toBe(3)
    expect(roleRank('Super Admin')).toBe(1)
    expect(roleRank('Manager')).toBe(0)
    expect(roleRank(null)).toBe(0)
  })
  test('highestRank: flags count as the top rank', () => {
    expect(highestRank(SYSTEM)).toBe(3)
    expect(highestRank(MERKEZ)).toBe(3)
    expect(highestRank(SUPER)).toBe(1)
    expect(highestRank(who([]))).toBe(0)
  })
})

describe('mayAssignRole', () => {
  test('the godmin role is given to nobody', () => {
    for (const caller of [SYSTEM, MERKEZ, SUPER, MANAGER]) {
      expect(mayAssignRole(caller, 'godmin')).toBe(false)
    }
  })
  test('a key user gives every other role', () => {
    for (const role of ['Content Manager Core Team', 'Super Admin', 'Manager', 'Field Manager', 'Auditor']) {
      expect(mayAssignRole(MERKEZ, role)).toBe(true)
      expect(mayAssignRole(SYSTEM, role)).toBe(true)
    }
  })
  test('Super Admin gives its own role and those below, never Merkez Ekip', () => {
    expect(mayAssignRole(SUPER, 'Super Admin')).toBe(true)
    expect(mayAssignRole(SUPER, 'Manager')).toBe(true)
    expect(mayAssignRole(SUPER, 'Auditor')).toBe(true)
    expect(mayAssignRole(SUPER, 'Content Manager Core Team')).toBe(false)
  })
  test('a lower account gives only what it holds or below', () => {
    expect(mayAssignRole(MANAGER, 'Manager')).toBe(true)
    expect(mayAssignRole(MANAGER, 'Auditor')).toBe(false)
    expect(mayAssignRole(MANAGER, 'Super Admin')).toBe(false)
  })
})

describe('mayTarget', () => {
  const systemRow = who([], { isGod: true, isSystem: true })
  test('the system account is touched only by itself', () => {
    expect(mayTarget(SYSTEM, systemRow)).toBe(true)
    expect(mayTarget(MERKEZ, systemRow)).toBe(false)
    expect(mayTarget(SUPER, systemRow)).toBe(false)
  })
  test('a key user touches everyone else, Super Admin included', () => {
    expect(mayTarget(MERKEZ, SUPER)).toBe(true)
    expect(mayTarget(MERKEZ, MERKEZ)).toBe(true)
    expect(mayTarget(MERKEZ, MANAGER)).toBe(true)
  })
  test('Super Admin touches peers and below, never a Merkez Ekip account', () => {
    expect(mayTarget(SUPER, SUPER)).toBe(true)
    expect(mayTarget(SUPER, MANAGER)).toBe(true)
    expect(mayTarget(SUPER, who(['Content Manager Core Team']))).toBe(false)
    expect(mayTarget(SUPER, who(['godmin']))).toBe(false)
  })
  test('a lower account does not touch Super Admin', () => {
    expect(mayTarget(MANAGER, SUPER)).toBe(false)
    expect(mayTarget(MANAGER, MANAGER)).toBe(true)
  })
})
