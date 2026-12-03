import { beforeEach, describe, expect, test } from 'bun:test'
import { BROKER_CLIENT_ID } from './broker'
import { brokerToken, brokerUserinfo, clearSpentCodes } from './brokerRoutes'
import { BROKER_LABEL, BROKER_SECRET_LABEL, derivedSecret, seal } from './seal'
import { ENV, NOW } from './testSupport'

const secret = derivedSecret(ENV, BROKER_SECRET_LABEL) ?? ''
const key = derivedSecret(ENV, BROKER_LABEL) ?? ''
const identity = { sub: 'user-1', email: 'ayse@firma.test', name: 'Ayse Kaya' }
let now = NOW
const deps = () => ({ env: ENV, now: () => now })
const sealed = (kind: string, ttl = 60) => seal(JSON.stringify({ kind, ...identity }), key, ttl, NOW)
const form = (code: string, overrides: { client_secret?: string } = {}) => ({
  code,
  client_id: BROKER_CLIENT_ID,
  client_secret: secret,
  redirect_uri: 'x',
  grant_type: 'authorization_code',
  ...overrides,
})

beforeEach(() => {
  clearSpentCodes()
  now = NOW
})

describe('brokerToken', () => {
  test('wrong secret or client: 401 invalid_client', async () => {
    const code = await sealed('code')
    const wrong = await brokerToken(form(code, { client_secret: 'nope' }), deps())
    expect(wrong.status).toBe(401)
    expect(await wrong.json()).toEqual({ error: 'invalid_client' })
    expect((await brokerToken({ ...form(code), client_id: 'other' }, deps())).status).toBe(401)
    expect((await brokerToken(undefined, deps())).status).toBe(401)
  })

  test('a valid code gives an access token that userinfo accepts', async () => {
    const response = await brokerToken(form(await sealed('code')), deps())
    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.token_type).toBe('Bearer')
    expect(body.expires_in).toBe(60)
    const info = await brokerUserinfo(`Bearer ${body.access_token}`, deps())
    expect(await info.json()).toEqual({ ...identity, email_verified: true })
  })

  test('the same code twice: invalid_grant', async () => {
    const code = await sealed('code')
    expect((await brokerToken(form(code), deps())).status).toBe(200)
    const again = await brokerToken(form(code), deps())
    expect(again.status).toBe(400)
    expect(await again.json()).toEqual({ error: 'invalid_grant' })
  })

  test('an expired code, an access token and garbage are invalid_grant', async () => {
    const code = await sealed('code', 60)
    now = NOW + 61
    expect((await brokerToken(form(code), deps())).status).toBe(400)
    now = NOW
    expect((await brokerToken(form(await sealed('access')), deps())).status).toBe(400)
    expect((await brokerToken(form('garbage'), deps())).status).toBe(400)
  })
})

describe('brokerUserinfo', () => {
  test('a good access token answers the identity', async () => {
    const response = await brokerUserinfo(`Bearer ${await sealed('access')}`, deps())
    expect(response.status).toBe(200)
    expect((await response.json()).email_verified).toBe(true)
  })

  test('a wrong, a code-kind, an expired and a missing token: 401', async () => {
    expect((await brokerUserinfo('Bearer nonsense', deps())).status).toBe(401)
    expect((await brokerUserinfo(`Bearer ${await sealed('code')}`, deps())).status).toBe(401)
    const old = await sealed('access', 60)
    now = NOW + 61
    expect((await brokerUserinfo(`Bearer ${old}`, deps())).status).toBe(401)
    expect((await brokerUserinfo(null, deps())).status).toBe(401)
  })
})
