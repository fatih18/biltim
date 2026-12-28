import { describe, expect, it } from 'bun:test'
import { refuseUncountedLogin } from './loginGate'

const JSON_TYPE = 'application/json'
const gate = (path: string, method = 'POST', body?: string, type = JSON_TYPE, env: Record<string, string> = {}) =>
  refuseUncountedLogin(
    new Request(`http://localhost:1001${path}`, { method, headers: { 'content-type': type }, body }),
    env
  )

describe('requests that must not reach the login limiter', () => {
  it('answers a login that names no account', async () => {
    for (const body of [undefined, '{}', '{"email":"  "}', '{"email":5}', '[]', 'null', '{']) {
      expect((await gate('/auth/login', 'POST', body))?.status).toBe(422)
    }
    expect((await gate('/auth/login', 'POST', 'email=a@b.co', 'text/plain'))?.status).toBe(422)
    expect((await gate('/x/auth/login/', 'POST', '{}'))?.status).toBe(422)
  })

  it('answers any other method', async () => {
    for (const method of ['GET', 'PUT', 'DELETE']) expect((await gate('/auth/login', method))?.status).toBe(405)
  })

  it('lets a named login through with its body unread, in every shape nucleus reads', async () => {
    const request = new Request('http://localhost:1001/auth/login', {
      method: 'POST',
      headers: { 'content-type': JSON_TYPE },
      body: '{"email":"a@b.co","password":"wrong"}',
    })
    expect(await refuseUncountedLogin(request, {})).toBeUndefined()
    expect(request.bodyUsed).toBe(false)
    expect(await gate('/auth/login', 'POST', 'email=a%40b.co', 'application/x-www-form-urlencoded')).toBeUndefined()
  })

  it('closes the demo sign-in only while it is off', async () => {
    expect((await gate('/auth/demo-sign-in', 'POST', '{}'))?.status).toBe(404)
    expect(await gate('/auth/demo-sign-in', 'POST', '{}', JSON_TYPE, { DEMO_SIGN_IN_SECRET: 's' })).toBeUndefined()
  })

  it('closes the session-approval routes, which would count against the login budget', async () => {
    for (const path of ['/sessions/approve', '/auth/sessions/reject']) {
      expect((await gate(path, 'GET'))?.status).toBe(404)
    }
  })

  it('leaves every other path alone', async () => {
    expect(await gate('/auth/logout', 'POST', '{}')).toBeUndefined()
    expect(await gate('/fiveSAudits', 'GET')).toBeUndefined()
  })
})
