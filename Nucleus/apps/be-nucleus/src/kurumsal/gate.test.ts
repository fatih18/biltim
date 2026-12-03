import { describe, expect, test } from 'bun:test'
import { enforceRequestRules } from '../guards/requestGuard'
import { BROKER_HEADER } from './broker'
import { enforceKurumsalGate } from './gate'
import { BROKER_SECRET_LABEL, derivedSecret } from './seal'
import { ENV } from './testSupport'

const secret = derivedSecret(ENV, BROKER_SECRET_LABEL) ?? ''
const at = (path: string, init?: RequestInit) => new Request(`http://localhost:1001${path}`, init)

describe('enforceKurumsalGate', () => {
  test('/auth/oauth/custom without the header goes to the real start', async () => {
    const refusal = await enforceKurumsalGate(at('/auth/oauth/custom'), ENV)
    expect(refusal?.status).toBe(302)
    expect(refusal?.headers.get('location')).toBe('/auth/kurumsal/start')
  })

  test('a wrong header is refused, the right one passes', async () => {
    expect((await enforceKurumsalGate(at('/auth/oauth/custom', { headers: { [BROKER_HEADER]: 'nope' } }), ENV))?.status).toBe(302)
    expect(await enforceKurumsalGate(at('/auth/oauth/custom', { headers: { [BROKER_HEADER]: secret } }), ENV)).toBeUndefined()
  })

  test('without SESSION_TOKEN_SECRET nothing passes', async () => {
    const request = at('/auth/oauth/custom', { headers: { [BROKER_HEADER]: secret } })
    expect((await enforceKurumsalGate(request, {}))?.status).toBe(302)
  })

  test('the callback and unrelated paths pass', async () => {
    expect(await enforceKurumsalGate(at('/auth/oauth/custom/callback?code=x&state=y'), ENV)).toBeUndefined()
    expect(await enforceKurumsalGate(at('/auth/oauth/microsoft'), ENV)).toBeUndefined()
    expect(await enforceKurumsalGate(at('/auth/oauth/customx'), ENV)).toBeUndefined()
    expect(await enforceKurumsalGate(at('/auth/oauth/custom', { method: 'POST' }), ENV)).toBeUndefined()
  })
})

describe('the 5S request rules leave the sign-in routes alone', () => {
  test('anonymous start and broker token are not judged', async () => {
    const start = at('/auth/kurumsal/start')
    const token = at('/auth/kurumsal/broker/token', { method: 'POST' })
    expect(await enforceRequestRules({ request: start, body: undefined, query: {} })).toBeUndefined()
    expect(await enforceRequestRules({ request: token, body: undefined, query: {} })).toBeUndefined()
  })
})

describe('the SAML endpoints', () => {
  test('the ACS post and the finish step are not judged by the 5S rules', async () => {
    const acs = at('/auth/kurumsal/saml/acs', { method: 'POST' })
    const finish = at('/auth/kurumsal/saml/finish')
    expect(await enforceRequestRules({ request: acs, body: undefined, query: {} })).toBeUndefined()
    expect(await enforceRequestRules({ request: finish, body: undefined, query: {} })).toBeUndefined()
  })
})
