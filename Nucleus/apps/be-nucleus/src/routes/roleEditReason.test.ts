import { expect, test } from 'bun:test'
import {
  HIGHER_ACCOUNT_REASON,
  KEY_ROLE_REASON,
  OWN_ACCOUNT_REASON,
  SYSTEM_ACCOUNT_REASON,
  accountReason,
  roleReason,
} from './roleEditReason'

const central = { isGod: true, roles: ['content manager core team'] }
const superAdmin = { isGod: false, roles: ['super admin'] }
const system = { isGod: true, isSystem: true, roles: ['godmin'] }
const auditor = { isGod: false, roles: ['auditor'] }

test('Merkez Ekip and the system account may give a Super Admin the Merkez Ekip role', () => {
  for (const caller of [central, system]) {
    expect(accountReason(caller, superAdmin, false)).toBeNull()
    expect(roleReason(caller, 'Content Manager Core Team')).toBeNull()
  }
})

test('each closed case names its own reason', () => {
  expect(accountReason(central, central, true)).toBe(OWN_ACCOUNT_REASON)
  expect(accountReason(central, system, false)).toBe(SYSTEM_ACCOUNT_REASON)
  expect(accountReason(system, system, true)).toBe(SYSTEM_ACCOUNT_REASON)
  expect(accountReason(superAdmin, central, false)).toBe(HIGHER_ACCOUNT_REASON)
  expect(accountReason(superAdmin, auditor, false)).toBeNull()
  expect(roleReason(superAdmin, 'Content Manager Core Team')).toBe(KEY_ROLE_REASON)
  expect(roleReason(superAdmin, 'Auditor')).toBeNull()
})
