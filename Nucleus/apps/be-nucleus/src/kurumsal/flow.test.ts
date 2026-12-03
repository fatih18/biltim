import { beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { FLOW_COOKIE, ID_COOKIE } from './cookies'
import { callbackKurumsal, startKurumsal } from './flow'
import type { TestIdp } from './oidc/testKit'
import type { JsonObject } from './oidc/types'
import { BROKER_LABEL, BROKER_SECRET_LABEL, ID_LABEL, derivedSecret, open, sameText } from './seal'
import { BROKER_HEADER } from './broker'
import { subjectNamespace } from './identity'
import { ENV, NOW, beginFlow, claimsFor, cookiePair, depsFor, freshIdp, get, resetCaches, settingsFor } from './testSupport'

beforeEach(resetCaches)

async function callback(idp: TestIdp, claims: (flowNonce: string) => JsonObject, options: { settings?: Parameters<typeof depsFor>[1] } = {}) {
  const { deps } = depsFor(idp, options.settings)
  const begun = await beginFlow(deps)
  idp.nextIdToken(await idp.signIdToken(claims(begun.flow.nonce)))
  const response = await callbackKurumsal(get(`/auth/kurumsal/callback?code=abc&state=${begun.flow.state}`, begun.cookie), deps)
  return { response, begun, deps }
}
const base = (idp: TestIdp, nonce: string, extra: JsonObject = {}) => claimsFor(idp, { nonce }, extra)

describe('startKurumsal', () => {
  test('not configured: back to the login page with the reason', async () => {
    const idp = await freshIdp()
    const { deps } = depsFor(idp, { settings: { enabled: false } })
    const response = await startKurumsal(get('/auth/kurumsal/start'), deps)
    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe('/login?error=kurumsal_not_configured')
  })

  test('happy path: IdP authorize URL, both cookies, broker header on the internal call', async () => {
    const idp = await freshIdp()
    const { deps, seen } = depsFor(idp)
    const response = await startKurumsal(get('/auth/kurumsal/start'), deps)
    const url = new URL(response.headers.get('location') ?? '')
    expect(`${url.origin}${url.pathname}`).toBe(idp.authorizationUrl)
    expect(url.searchParams.get('client_id')).toBe(idp.clientId)
    expect(url.searchParams.get('redirect_uri')).toBe('http://5s.test/auth/kurumsal/callback')
    expect(url.searchParams.get('scope')).toBe('openid profile email')
    expect(url.searchParams.get('state')).toBeTruthy()
    expect(url.searchParams.get('nonce')).toBeTruthy()
    expect(url.searchParams.get('code_challenge')).toBeTruthy()
    expect(url.searchParams.get('code_challenge_method')).toBe('S256')
    const cookies = response.headers.getSetCookie()
    expect(cookies.some((c) => c.startsWith('oauth_state=NUC'))).toBe(true)
    expect(cookies.some((c) => c.startsWith(`${FLOW_COOKIE}=`) && c.includes('Path=/auth/kurumsal') && c.includes('HttpOnly'))).toBe(true)
    expect(sameText(seen.nucleusHeaders[0]?.get(BROKER_HEADER) ?? '', derivedSecret(ENV, BROKER_SECRET_LABEL) ?? '')).toBe(true)
  })

  test('nucleus answers 404: kurumsal_server', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => undefined)
    const idp = await freshIdp()
    const { deps } = depsFor(idp, { nucleus: 'missing' })
    const response = await startKurumsal(get('/auth/kurumsal/start'), deps)
    expect(response.headers.get('location')).toBe('/login?error=kurumsal_server')
    warn.mockRestore()
  })
})

describe('callbackKurumsal', () => {
  test('happy path: sealed code to nucleus, flow cookie cleared, id cookie holds the id_token', async () => {
    const idp = await freshIdp()
    const { response, begun } = await callback(idp, (nonce) => base(idp, nonce))
    const location = response.headers.get('location') ?? ''
    expect(location.startsWith('/auth/oauth/custom/callback?code=')).toBe(true)
    expect(location.endsWith('&state=NUC')).toBe(true)
    const cookies = response.headers.getSetCookie()
    expect(cookies.find((c) => c.startsWith(`${FLOW_COOKIE}=;`))).toContain('Max-Age=0')
    const idCookie = cookies.find((c) => c.startsWith(`${ID_COOKIE}=`)) ?? ''
    const sealedId = cookiePair(idCookie).slice(ID_COOKIE.length + 1)
    const token = await open(sealedId, derivedSecret(ENV, ID_LABEL) ?? '', NOW)
    expect(token?.split('.').length).toBe(3)
    const code = decodeURIComponent(new URL(location, 'http://x').searchParams.get('code') ?? '')
    const payload = JSON.parse((await open(code, derivedSecret(ENV, BROKER_LABEL) ?? '', NOW)) ?? '{}')
    expect(payload).toEqual({ kind: 'code', sub: `${subjectNamespace(settingsFor(idp).profiles.test, idp.issuer)}:user-1`, email: 'ayse@firma.test', name: 'Ayse Kaya' })
    expect(begun.flow.nucleusState).toBe('NUC')
  })

  test.each([
    ['wrong state', 'kurumsal_state'],
    ['missing cookie', 'kurumsal_state'],
    ['IdP error', 'kurumsal_idp_error'],
  ])('%s', async (name, code) => {
    const warn = spyOn(console, 'warn').mockImplementation(() => undefined)
    const idp = await freshIdp()
    const { deps } = depsFor(idp)
    const begun = await beginFlow(deps)
    const path = {
      'wrong state': '/auth/kurumsal/callback?code=abc&state=other',
      'missing cookie': `/auth/kurumsal/callback?code=abc&state=${begun.flow.state}`,
      'IdP error': '/auth/kurumsal/callback?error=access_denied&state=x',
    }[name] ?? ''
    const response = await callbackKurumsal(get(path, name === 'missing cookie' ? undefined : begun.cookie), deps)
    expect(response.headers.get('location')).toBe(`/login?error=${code}`)
    expect(response.headers.getSetCookie()[0]).toContain('Max-Age=0')
    warn.mockRestore()
  })

  test('bad signature, wrong nonce: kurumsal_id_token', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => undefined)
    const idp = await freshIdp()
    const forger = await freshIdp(idp.issuer)
    const { deps } = depsFor(idp)
    const begun = await beginFlow(deps)
    const claims = base(idp, begun.flow.nonce)
    const request = () => get(`/auth/kurumsal/callback?code=abc&state=${begun.flow.state}`, begun.cookie)
    idp.nextIdToken(await forger.signIdToken(claims))
    expect((await callbackKurumsal(request(), deps)).headers.get('location')).toBe('/login?error=kurumsal_id_token')
    idp.nextIdToken(await idp.signIdToken({ ...claims, nonce: 'other' }))
    expect((await callbackKurumsal(request(), deps)).headers.get('location')).toBe('/login?error=kurumsal_id_token')
    warn.mockRestore()
  })

  test('unverified e-mail: refused by the rule, allowed when the rule is off', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => undefined)
    const idp = await freshIdp()
    const claims = (nonce: string) => base(idp, nonce, { email_verified: false })
    const refused = await callback(idp, claims)
    expect(refused.response.headers.get('location')).toBe('/login?error=kurumsal_email_not_verified')
    const idp2 = await freshIdp()
    const allowed = await callback(idp2, (nonce) => base(idp2, nonce, { email_verified: false }), { settings: { settings: { profile: { requireVerifiedEmail: false } } } })
    expect(allowed.response.headers.get('location')?.startsWith('/auth/oauth/custom/callback?code=')).toBe(true)
    warn.mockRestore()
  })

  test('a failing callback never leaks the id_token or the national id number', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => undefined)
    const idp = await freshIdp()
    const { deps } = depsFor(idp)
    const begun = await beginFlow(deps)
    const token = await idp.signIdToken({ ...base(idp, begun.flow.nonce, { turkishCitizenshipNumber: '12345678901' }), nonce: 'wrong' })
    idp.nextIdToken(token)
    const response = await callbackKurumsal(get(`/auth/kurumsal/callback?code=abc&state=${begun.flow.state}`, begun.cookie), deps)
    const visible = [response.headers.get('location') ?? '', ...response.headers.getSetCookie().map((c) => c.split('=')[0] ?? ''), ...warn.mock.calls.flat().map(String)].join('\n')
    expect(visible).not.toContain(token)
    expect(visible).not.toContain('12345678901')
    expect(warn.mock.calls.length).toBeGreaterThan(0)
    warn.mockRestore()
  })
})

