import { beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { FLOW_COOKIE, ID_COOKIE } from './cookies'
import { callbackKurumsal } from './flow'
import type { TestIdp } from './oidc/testKit'
import type { JsonObject } from './oidc/types'
import { type SettingsOverrides, ENV, beginFlow, claimsFor, depsFor, freshIdp, get, resetCaches } from './testSupport'
import { BROKER_LABEL, derivedSecret, open } from './seal'

beforeEach(resetCaches)

type Options = { settings?: SettingsOverrides; ensure?: 'created' | 'exists' | 'failed' | 'privileged' }

async function signIn(idp: TestIdp, extra: JsonObject, options: Options = {}) {
  const { deps, seen } = depsFor(idp, options)
  const begun = await beginFlow(deps)
  idp.nextIdToken(await idp.signIdToken(claimsFor(idp, begun.flow, extra)))
  const response = await callbackKurumsal(get(`/auth/kurumsal/callback?code=abc&state=${begun.flow.state}`, begun.cookie), deps)
  return { response, seen }
}

describe('id_token with a national identity claim', () => {
  test('sign-in works but the id_token is not kept (sign-out stays local)', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => undefined)
    const idp = await freshIdp()
    const { response } = await signIn(idp, { turkishCitizenshipNumber: '12345678901' })
    expect(response.headers.get('location')?.startsWith('/auth/oauth/custom/callback?code=')).toBe(true)
    expect(response.headers.getSetCookie().some((c) => c.startsWith(`${ID_COOKIE}=`) && !c.includes('Max-Age=0'))).toBe(false)
    expect(response.headers.getSetCookie().some((c) => c.startsWith(`${FLOW_COOKIE}=;`))).toBe(true)
    const code = decodeURIComponent(new URL(response.headers.get('location') ?? '', 'http://x').searchParams.get('code') ?? '')
    expect(await open(code, derivedSecret(ENV, BROKER_LABEL) ?? '', 1_900_000_000)).not.toContain('12345678901')
    expect(JSON.stringify(warn.mock.calls)).not.toContain('12345678901')
    warn.mockRestore()
  })

  test('a nested national identity claim counts too', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => undefined)
    const idp = await freshIdp()
    const { response } = await signIn(idp, { extra: { TCKN: '12345678901' } })
    expect(response.headers.getSetCookie().some((c) => c.startsWith(`${ID_COOKIE}=`))).toBe(false)
    warn.mockRestore()
  })
})

describe('IdP error parameter', () => {
  test('a known code is logged, free text never is', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => undefined)
    const idp = await freshIdp()
    const { deps } = depsFor(idp)
    await callbackKurumsal(get('/auth/kurumsal/callback?error=access_denied'), deps)
    await callbackKurumsal(get('/auth/kurumsal/callback?error=%3Cscript%3Ealert(1)%3C%2Fscript%3E%20ayse%40firma.test'), deps)
    const logged = warn.mock.calls.flat().map(String).join('\n')
    expect(logged).toContain('"access_denied"')
    expect(logged).toContain('"unrecognized"')
    expect(logged).not.toContain('script')
    expect(logged).not.toContain('ayse')
    warn.mockRestore()
  })
})

describe('External users', () => {
  test('the account is opened with the chosen role after the checks', async () => {
    const idp = await freshIdp()
    const { response, seen } = await signIn(idp, {}, { settings: { profile: { userType: 'external', defaultRole: 'Auditor' } } })
    expect(response.headers.get('location')?.startsWith('/auth/oauth/custom/callback?code=')).toBe(true)
    expect(seen.ensured).toEqual([{ email: 'ayse@firma.test', name: 'Ayse Kaya', defaultRole: 'Auditor' }])
  })

  test('Internal users are never created', async () => {
    const idp = await freshIdp()
    const { seen } = await signIn(idp, {})
    expect(seen.ensured.length).toBe(0)
  })

  test('an account with a staff role is refused; a failed creation is refused', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => undefined)
    const external: SettingsOverrides = { profile: { userType: 'external' } }
    const idp = await freshIdp()
    const privileged = await signIn(idp, {}, { settings: external, ensure: 'privileged' })
    expect(privileged.response.headers.get('location')).toBe('/login?error=kurumsal_account_privileged')
    const idp2 = await freshIdp()
    const failed = await signIn(idp2, {}, { settings: external, ensure: 'failed' })
    expect(failed.response.headers.get('location')).toBe('/login?error=kurumsal_account')
    warn.mockRestore()
  })

  test('another environment is another namespace for the same subject', async () => {
    const idp = await freshIdp()
    const a = await signIn(idp, {})
    const idp2 = await freshIdp(idp.issuer)
    const b = await signIn(idp2, {}, { settings: { profile: { id: 'prod' } } })
    const subOf = async (response: Response) => {
      const code = decodeURIComponent(new URL(response.headers.get('location') ?? '', 'http://x').searchParams.get('code') ?? '')
      return JSON.parse((await open(code, derivedSecret(ENV, BROKER_LABEL) ?? '', 1_900_000_000)) ?? '{}').sub
    }
    expect(await subOf(a.response)).not.toBe(await subOf(b.response))
  })
})
