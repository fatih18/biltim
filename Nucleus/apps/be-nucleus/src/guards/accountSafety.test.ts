import { describe, expect, it } from 'bun:test'
import { enforceAccountSafety } from './accountSafety'
import { RESERVED_ROLE_NAME_MESSAGE } from './roleNameRule'
import { enforceRequestRules } from './requestGuard'
import type { Caller, QueryParam } from './caller'

const SYSTEM: Caller = { userId: 'u-sys', isGod: true, isSystem: true, roles: ['godmin'] }
const KEY: Caller = { userId: 'u-key', isGod: true, roles: ['content manager core team'] }
const SUPER_ADMIN: Caller = { userId: 'u-sa', isGod: false, roles: ['super admin'] }

const SYS_ID = 'c0ffee00-1111-4222-8333-444455556666'
const KEY_ID = 'c0ffee00-1111-4222-8333-444455557777'
const AUDITOR_ID = 'c0ffee00-1111-4222-8333-444455558888'
const ROLE_AUDITOR = 'd0ffee00-1111-4222-8333-000000000001'
const ROLE_CUSTOM = 'd0ffee00-1111-4222-8333-000000000002'

const SESSION = { cookie: 'nucleus_session_token=s1' }
const build = (method: string, path: string, payload?: object, headers: Record<string, string> = SESSION) =>
  new Request(`http://localhost:4001${path}`, {
    method,
    headers: payload === undefined ? headers : { ...headers, 'content-type': 'application/json' },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  })

/** users: the system account, a key account, an auditor; roles: a system role and a custom one. */
const read = async (text: string, params: QueryParam[]) => {
  const ids = Array.isArray(params[0]) ? params[0] : []
  if (text.includes('from main.users u')) {
    return [
      { id: SYS_ID, is_system: true, is_key: true },
      { id: KEY_ID, is_system: false, is_key: true },
      { id: AUDITOR_ID, is_system: false, is_key: false },
    ].filter((u) => ids.includes(u.id))
  }
  if (text.includes('from main.roles r')) {
    return [
      { id: ROLE_AUDITOR, name: 'auditor' },
      { id: ROLE_CUSTOM, name: 'visitor' },
    ].filter((r) => ids.includes(r.id))
  }
  return []
}

const run = (request: Request, caller: Caller | null) => enforceAccountSafety({ request, body: undefined, read, caller })
const refused = async (request: Request, caller: Caller | null, status: number, message?: string) => {
  const res = await run(request, caller)
  expect(res?.status).toBe(status)
  if (message) expect((await res?.json()).message).toBe(message)
}

describe('rule A: /auth/admin is the system account’s', () => {
  const ONLY = 'Bu işlem yalnız sistem hesabına açıktır. Kullanıcı işlemleri Kullanıcılar ekranından yapılır.'
  it('passes the system caller and refuses everyone else', async () => {
    for (const path of ['/auth/admin', '/auth/admin/lock-user', '/auth/admin/set-user-password/']) {
      expect(await run(build('POST', path, { userId: AUDITOR_ID }), SYSTEM)).toBeUndefined()
      await refused(build('POST', path, { userId: AUDITOR_ID }), KEY, 403, ONLY)
      await refused(build('POST', path, { userId: AUDITOR_ID }), SUPER_ADMIN, 403, ONLY)
    }
  })
  it('answers 401 when the caller is unknown', async () => {
    await refused(build('POST', '/auth/admin/lock-user', {}), null, 401, 'Oturum doğrulanamadı; lütfen yeniden giriş yapın.')
  })
  it('does not touch lookalike paths', async () => {
    expect(await run(build('POST', '/auth/administrator', {}), KEY)).toBeUndefined()
  })
})

describe('rule B: generic users writes', () => {
  it('keeps the system account from everyone but the system caller', async () => {
    await refused(build('PATCH', `/users/${SYS_ID}`, { firstName: 'x' }), KEY, 403, 'Sistem hesabı (godmin) değiştirilemez.')
    await refused(build('PUT', `/users/${SYS_ID.toUpperCase()}`, { email: 'x@y.z' }), SUPER_ADMIN, 403)
    await refused(build('DELETE', `/users/${SYS_ID}`), KEY, 403)
    await refused(build('PUT', '/users/bulk', [{ id: SYS_ID, data: { email: 'x@y.z' } }]), KEY, 403)
    await refused(build('DELETE', '/users/bulk', [SYS_ID]), KEY, 403)
    expect(await run(build('PATCH', `/users/${SYS_ID}`, { firstName: 'x' }), SYSTEM)).toBeUndefined()
  })
  it('keeps a key account from everyone but a key caller', async () => {
    const message = 'Merkez Ekip hesabını yalnız Merkez Ekip değiştirebilir.'
    await refused(build('PATCH', `/users/${KEY_ID}`, { firstName: 'x' }), SUPER_ADMIN, 403, message)
    await refused(build('PUT', '/users/bulk', [{ id: KEY_ID, data: { firstName: 'x' } }]), SUPER_ADMIN, 403, message)
    expect(await run(build('PATCH', `/users/${KEY_ID}`, { firstName: 'x' }), KEY)).toBeUndefined()
  })
  it('lets a key user edit an ordinary account’s name', async () => {
    expect(await run(build('PATCH', `/users/${AUDITOR_ID}`, { firstName: 'x' }), KEY)).toBeUndefined()
    expect(await run(build('PUT', '/users/bulk', [{ id: AUDITOR_ID, data: { firstName: 'x' } }]), KEY)).toBeUndefined()
    expect(await run(build('POST', '/users', { email: 'a@b.c' }), KEY)).toBeUndefined()
    expect(await run(build('POST', '/users/bulk', [{ email: 'a@b.c' }]), KEY)).toBeUndefined()
  })
  it('keeps account state and password for the system caller', async () => {
    const message = 'Hesap durumu ve şifre Kullanıcılar ekranından değiştirilir.'
    for (const field of ['isActive', 'is_active', 'isLocked', 'lockedUntil', 'password', 'isGod', 'failedLoginAttempts']) {
      await refused(build('PATCH', `/users/${AUDITOR_ID}`, { [field]: false }), KEY, 403, message)
    }
    await refused(build('POST', '/users', { email: 'a@b.c', password: 'x' }), KEY, 403, message)
    await refused(build('POST', '/users/bulk', [{ email: 'a@b.c' }, { isActive: true }]), KEY, 403, message)
    await refused(build('PUT', '/users/bulk', [{ id: AUDITOR_ID, data: { isLocked: true } }]), SUPER_ADMIN, 403, message)
    expect(await run(build('PATCH', `/users/${AUDITOR_ID}`, { isActive: false }), SYSTEM)).toBeUndefined()
  })
  it('keeps deleting for the system caller', async () => {
    const message = 'Hesap silme Kullanıcılar ekranından yapılır.'
    await refused(build('DELETE', `/users/${AUDITOR_ID}`), KEY, 403, message)
    await refused(build('DELETE', '/users/bulk', [AUDITOR_ID]), KEY, 403, message)
    expect(await run(build('DELETE', `/users/${AUDITOR_ID}`), SYSTEM)).toBeUndefined()
    expect(await run(build('DELETE', '/users/bulk', [AUDITOR_ID]), SYSTEM)).toBeUndefined()
  })
  it('refuses a bulk body it cannot read, and answers 401 for an unknown caller', async () => {
    await refused(build('PUT', '/users/bulk', { id: AUDITOR_ID }), KEY, 400)
    await refused(build('POST', '/users/bulk', [1, 2]), KEY, 400)
    await refused(build('PATCH', `/users/${AUDITOR_ID}`, { firstName: 'x' }), null, 401)
  })
})

describe('rule C: generic role assignments', () => {
  it('is the system caller’s alone', async () => {
    const message = 'Roller Kullanıcılar ekranından verilir ve alınır.'
    for (const path of ['/userRoles', '/userRoles/abc', '/userRoles/bulk', '/user_roles', '/userRoles/']) {
      for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
        expect(await run(build(method, path, {}), SYSTEM)).toBeUndefined()
        await refused(build(method, path, {}), KEY, 403, message)
        await refused(build(method, path, {}), SUPER_ADMIN, 403, message)
      }
    }
    await refused(build('POST', '/userRoles', {}), null, 401)
    expect(await run(build('GET', '/userRoles'), KEY)).toBeUndefined()
  })
})

describe('rule D: the six named roles', () => {
  const message = 'Sistem rolü silinemez, adı değiştirilemez ve pasife alınamaz.'
  it('refuses a delete, even for the system account', async () => {
    await refused(build('DELETE', `/roles/${ROLE_AUDITOR}`), SYSTEM, 403, message)
    await refused(build('DELETE', '/roles/bulk', [ROLE_CUSTOM, ROLE_AUDITOR]), SYSTEM, 403, message)
  })
  it('refuses a rename or a deactivation, allows alias and description', async () => {
    await refused(build('PATCH', `/roles/${ROLE_AUDITOR}`, { name: 'Inspector' }), SYSTEM, 403, message)
    await refused(build('PUT', `/roles/${ROLE_AUDITOR}`, { isActive: false }), KEY, 403, message)
    await refused(build('PUT', '/roles/bulk', [{ id: ROLE_AUDITOR, data: { name: 'x' } }]), KEY, 403, message)
    expect(await run(build('PATCH', `/roles/${ROLE_AUDITOR}`, { alias: 'Denetçi', description: 'd' }), KEY)).toBeUndefined()
    expect(await run(build('PATCH', `/roles/${ROLE_AUDITOR}`, { name: ' Auditor ', isActive: true }), KEY)).toBeUndefined()
  })
  it('leaves a custom role free', async () => {
    expect(await run(build('DELETE', `/roles/${ROLE_CUSTOM}`), KEY)).toBeUndefined()
    expect(await run(build('PATCH', `/roles/${ROLE_CUSTOM}`, { name: 'x', isActive: false }), SUPER_ADMIN)).toBeUndefined()
    expect(await run(build('PUT', '/roles/bulk', [{ id: ROLE_CUSTOM, data: { name: 'x' } }]), KEY)).toBeUndefined()
  })
  it('refuses creating a role named like a system role, in any case or padding (422)', async () => {
    for (const name of ['godmin', 'GODMIN', '  Content Manager Core Team ', 'Super Admin', 'MANAGER', 'field manager', 'Auditor']) {
      await refused(build('POST', '/roles', { name }), KEY, 422, RESERVED_ROLE_NAME_MESSAGE)
    }
    await refused(build('POST', '/roles/bulk', [{ name: 'visitor2' }, { name: ' GodMin' }]), SYSTEM, 422, RESERVED_ROLE_NAME_MESSAGE)
    expect(await run(build('POST', '/roles', { name: 'Visitor' }), KEY)).toBeUndefined()
  })
  it('refuses renaming any role to a system name, but lets a system role keep its own', async () => {
    await refused(build('PATCH', `/roles/${ROLE_CUSTOM}`, { name: 'GodMin ' }), KEY, 422, RESERVED_ROLE_NAME_MESSAGE)
    await refused(build('PUT', `/roles/${ROLE_CUSTOM}`, { name: 'auditor' }), SUPER_ADMIN, 422, RESERVED_ROLE_NAME_MESSAGE)
    await refused(
      build('PUT', '/roles/bulk', [{ id: ROLE_CUSTOM, data: { name: 'ok' } }, { id: ROLE_CUSTOM, data: { name: 'Manager' } }]),
      KEY,
      422,
      RESERVED_ROLE_NAME_MESSAGE
    )
    expect(await run(build('PATCH', `/roles/${ROLE_AUDITOR}`, { name: 'AUDITOR', alias: 'Denetçi' }), KEY)).toBeUndefined()
  })
  it('leaves an unreadable create body to a 400', async () => {
    await refused(new Request('http://localhost:4001/roles', { method: 'POST', headers: SESSION, body: '{' }), KEY, 400)
  })
})

describe('what is never judged', () => {
  it('lets a request without credentials through, and every GET outside /auth/admin', async () => {
    expect(await run(build('DELETE', `/users/${SYS_ID}`, undefined, {}), KEY)).toBeUndefined()
    expect(await run(build('POST', '/auth/admin/lock-user', {}, {}), KEY)).toBeUndefined()
    for (const path of [`/users/${SYS_ID}`, '/users', '/userRoles', `/roles/${ROLE_AUDITOR}`]) {
      expect(await run(build('GET', path), SUPER_ADMIN)).toBeUndefined()
    }
  })
  it('runs ahead of the business rules in the request guard', async () => {
    const res = await enforceRequestRules({
      request: build('DELETE', `/users/${AUDITOR_ID}`),
      body: undefined,
      query: {},
      read,
      caller: KEY,
    })
    expect(res?.status).toBe(403)
  })
})
