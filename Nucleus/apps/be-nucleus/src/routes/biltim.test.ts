import { describe, expect, it } from 'bun:test'
import type { Caller } from '../guards/caller'
import { canonicalUserId, highestRank, isSameUser, mayAssignRole, mayTarget, roleRank } from './biltim'

// The system account: the is_god flag. Merkez Ekip is a key user: isGod too, but not the system.
const SYSTEM: Caller = { userId: 'u-sys', isGod: true, isSystem: true, roles: [] }
const GOD: Caller = { userId: 'u-god', isGod: true, isSystem: true, roles: ['godmin'] }
const SUPER: Caller = { userId: 'u-sa', isGod: false, roles: ['super admin'] }
const CENTRAL: Caller = { userId: 'u-ce', isGod: true, roles: ['content manager core team', 'godmin'] }
const MANAGER: Caller = { userId: 'u-m', isGod: false, roles: ['manager'] }
const AUDITOR: Caller = { userId: 'u-aud', isGod: false, roles: ['auditor'] }
const FIELD_MANAGER: Caller = { userId: 'u-fm', isGod: false, roles: ['field manager'] }

describe('roleRank', () => {
  it('ranks Merkez Ekip with godmin, above Super Admin, above the plant roles', () => {
    expect(roleRank('content manager core team')).toBe(roleRank('godmin'))
    expect(roleRank('content manager core team')).toBeGreaterThan(roleRank('super admin'))
    for (const plant of ['manager', 'field manager', 'auditor', 'something new']) {
      expect(roleRank(plant)).toBeLessThan(roleRank('super admin'))
    }
  })

  it('reads role names the way the roles table spells them', () => {
    // main.roles holds "Super Admin"; Caller.roles holds "super admin".
    expect(roleRank('Super Admin')).toBe(roleRank('super admin'))
    expect(roleRank('  Content Manager Core Team ')).toBe(roleRank('content manager core team'))
  })

  it('takes the highest of several roles, and the god flag alone', () => {
    expect(highestRank({ isGod: false, roles: ['auditor', 'super admin'] })).toBe(roleRank('super admin'))
    expect(highestRank(SYSTEM)).toBe(roleRank('godmin'))
    expect(highestRank({ isGod: false, roles: [] })).toBe(0)
  })
})

describe('mayAssignRole', () => {
  it('lets Merkez Ekip hand out every role except godmin', () => {
    expect(mayAssignRole(CENTRAL, 'Content Manager Core Team')).toBe(true)
    expect(mayAssignRole(CENTRAL, 'Super Admin')).toBe(true)
    expect(mayAssignRole(CENTRAL, 'Auditor')).toBe(true)
    expect(mayAssignRole(CENTRAL, 'Field Manager')).toBe(true)
    expect(mayAssignRole(CENTRAL, 'Manager')).toBe(true)
    expect(mayAssignRole(CENTRAL, 'godmin')).toBe(false)
  })

  it('never hands out godmin, the system account included', () => {
    for (const caller of [SYSTEM, GOD, CENTRAL, SUPER, MANAGER]) {
      expect(mayAssignRole(caller, 'godmin')).toBe(false)
      expect(mayAssignRole(caller, ' GODMIN ')).toBe(false)
    }
  })

  it('lets the system account hand out every other role', () => {
    expect(mayAssignRole(SYSTEM, 'Super Admin')).toBe(true)
    expect(mayAssignRole(SYSTEM, 'Content Manager Core Team')).toBe(true)
  })

  it('lets a Super Admin hand out Super Admin and the plant roles, never Merkez Ekip', () => {
    expect(mayAssignRole(SUPER, 'Super Admin')).toBe(true)
    expect(mayAssignRole(SUPER, 'Auditor')).toBe(true)
    expect(mayAssignRole(SUPER, 'Manager')).toBe(true)
    expect(mayAssignRole(SUPER, 'Content Manager Core Team')).toBe(false)
  })

  it('lets a plant role hand out only what it holds or what ranks below it', () => {
    expect(mayAssignRole(MANAGER, 'Manager')).toBe(true)
    expect(mayAssignRole(MANAGER, 'Auditor')).toBe(false)
    expect(mayAssignRole(MANAGER, 'Content Manager Core Team')).toBe(false)
  })
})

describe('mayTarget', () => {
  const account = (roles: string[], isGod = false, isSystem = false) => ({ isGod, isSystem, roles })
  const KEY = account(['content manager core team'], true)
  const SYSTEM_ROW = account([], true, true)

  it('lets Merkez Ekip manage a Super Admin and another Merkez Ekip', () => {
    expect(mayTarget(CENTRAL, account(['super admin']))).toBe(true)
    expect(mayTarget(CENTRAL, account(['auditor', 'super admin']))).toBe(true)
    expect(mayTarget(CENTRAL, KEY)).toBe(true)
  })

  it('lets nobody but the system account touch the system account', () => {
    expect(mayTarget(SYSTEM, SYSTEM_ROW)).toBe(true)
    expect(mayTarget(CENTRAL, SYSTEM_ROW)).toBe(false)
    expect(mayTarget(SUPER, SYSTEM_ROW)).toBe(false)
    expect(mayTarget(MANAGER, SYSTEM_ROW)).toBe(false)
    expect(mayTarget(CENTRAL, account(['godmin'], true, true))).toBe(false)
  })

  it('keeps a Super Admin off every key user', () => {
    expect(mayTarget(SUPER, KEY)).toBe(false)
    expect(mayTarget(SUPER, account(['godmin'], true))).toBe(false)
    expect(mayTarget(SUPER, SYSTEM_ROW)).toBe(false)
  })

  it('lets a Super Admin manage Super Admins and the plant roles', () => {
    expect(mayTarget(SUPER, account(['super admin']))).toBe(true)
    expect(mayTarget(SUPER, account(['auditor']))).toBe(true)
    expect(mayTarget(SUPER, account([]))).toBe(true)
  })

  it('never lets a plant role reach a Super Admin or a key user', () => {
    expect(mayTarget(AUDITOR, KEY)).toBe(false)
    expect(mayTarget(FIELD_MANAGER, account(['super admin']))).toBe(false)
  })

  it('lets a plant role reach the plant roles, as before', () => {
    expect(mayTarget(MANAGER, account(['manager']))).toBe(true)
    expect(mayTarget(MANAGER, account(['auditor']))).toBe(true)
    expect(mayTarget(AUDITOR, account(['field manager']))).toBe(true)
  })
})

describe('isSameUser', () => {
  const OWN = '6f0c2a1e-3b4d-4c5e-8f60-718293a4b5c6'

  it('sees the caller behind padding, capitals, braces or missing hyphens', () => {
    // The bypass: " <own id>" passed a raw === and targetOf then trimmed it.
    expect(isSameUser(` ${OWN}`, OWN)).toBe(true)
    expect(isSameUser(`${OWN}\n`, OWN)).toBe(true)
    expect(isSameUser(OWN.toUpperCase(), OWN)).toBe(true)
    expect(isSameUser(`{${OWN}}`, OWN)).toBe(true)
    expect(isSameUser(OWN.replace(/-/g, ''), OWN)).toBe(true)
  })

  it('keeps two different accounts apart', () => {
    expect(isSameUser('6f0c2a1e-3b4d-4c5e-8f60-718293a4b5c7', OWN)).toBe(false)
    expect(isSameUser('', OWN)).toBe(false)
    expect(isSameUser(undefined, undefined)).toBe(false)
    expect(isSameUser('   ', '')).toBe(false)
  })

  it('prints a uuid the way Postgres does, and leaves anything else trimmed', () => {
    expect(canonicalUserId(`  {${OWN.toUpperCase().replace(/-/g, '')}} `)).toBe(OWN)
    expect(canonicalUserId(' U-1 ')).toBe('u-1')
  })
})
