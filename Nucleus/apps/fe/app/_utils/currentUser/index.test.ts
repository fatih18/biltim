import { describe, expect, test } from 'bun:test'
import { currentUserIdOf, isGodminUser, isSystemAccountUser } from './index'

const roles = (...names: string[]) => names.map((name) => ({ name }))
const shapes = (me: object) => [
  { label: 'flat', user: me },
  { label: 'wrapped in data', user: { data: me } },
]

describe.each(shapes({}).map((s) => s.label))('/auth/me shape: %s', (label) => {
  const wrap = (me: object) => (label === 'flat' ? me : { data: me })

  test('Merkez Ekip is a key user but not the system account', () => {
    const user = wrap({ id: 'a', roles: roles('Content Manager Core Team') })
    expect(isGodminUser(user)).toBe(true)
    expect(isSystemAccountUser(user)).toBe(false)
  })
  test('role name is folded: case and padding, never inner spaces', () => {
    const user = wrap({ roles: roles('  content MANAGER core team ') })
    expect(isGodminUser(user)).toBe(true)
    expect(isSystemAccountUser(user)).toBe(false)
  })
  test('the is_god flag is both', () => {
    const user = wrap({ is_god: true, roles: [] })
    expect(isGodminUser(user)).toBe(true)
    expect(isSystemAccountUser(user)).toBe(true)
  })
  test('the isGod flag and the nested user flag count too', () => {
    expect(isSystemAccountUser(wrap({ isGod: true }))).toBe(true)
    expect(isSystemAccountUser(wrap({ user: { is_god: true } }))).toBe(true)
    expect(isGodminUser(wrap({ user: { is_god: true } }))).toBe(true)
  })
  test('the godmin role without the flag: key user, not system account', () => {
    const user = wrap({ roles: roles('godmin') })
    expect(isGodminUser(user)).toBe(true)
    expect(isSystemAccountUser(user)).toBe(false)
  })
  test.each(['Super Admin', 'Manager', 'Auditor', 'Field Manager'])('%s is neither', (name) => {
    const user = wrap({ roles: roles(name) })
    expect(isGodminUser(user)).toBe(false)
    expect(isSystemAccountUser(user)).toBe(false)
  })
  test('a flag set to a non-true value does not count', () => {
    expect(isGodminUser(wrap({ is_god: 'true', roles: [] }))).toBe(false)
    expect(isSystemAccountUser(wrap({ is_god: 1 }))).toBe(false)
  })
})

describe('missing input', () => {
  test('nothing, strings and roleless objects are refused', () => {
    for (const value of [null, undefined, 'godmin', 7, {}, { roles: 'godmin' }, { roles: [null, {}] }]) {
      expect(isGodminUser(value)).toBe(false)
      expect(isSystemAccountUser(value)).toBe(false)
    }
  })
})

test('currentUserIdOf reads either shape', () => {
  expect(currentUserIdOf({ id: 'x' })).toBe('x')
  expect(currentUserIdOf({ data: { user: { id: 'y' } } })).toBe('y')
  expect(currentUserIdOf(null)).toBe('')
})
