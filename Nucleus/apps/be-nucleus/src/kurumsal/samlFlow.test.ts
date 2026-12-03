import { beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { inflateRawSync } from 'node:zlib'
import { FLOW_COOKIE, PENDING_COOKIE } from './cookies'
import { startKurumsal } from './flow'
import type { FlowDeps } from './flowKit'
import { subjectNamespace } from './identity'
import { acsKurumsal, finishKurumsal } from './samlFlow'
import { BROKER_LABEL, derivedSecret, open } from './seal'
import { ISSUER, NOW as SAML_NOW, PARAMS, buildResponse, encodeResponse } from './saml/testDocs'
import { type TestKey, makeTestKey } from './saml/testKit'
import { settingsFrom } from './settings'
import { ENV, LOOPBACK, cookiePair, get, resetCaches } from './testSupport'

beforeEach(resetCaches)

const ACS_URL = 'https://app.test/auth/kurumsal/saml/acs'
const SP_ID = 'https://app.test/auth/kurumsal/saml'
const MD = 'urn:oasis:names:tc:SAML:2.0:metadata'
const DS = 'http://www.w3.org/2000/09/xmldsig#'

const metadataFor = (key: TestKey): string =>
  `<md:EntityDescriptor xmlns:md="${MD}" xmlns:ds="${DS}" entityID="${ISSUER}"><md:IDPSSODescriptor protocolSupportEnumeration="urn:oasis:names:tc:SAML:2.0:protocol"><md:KeyDescriptor use="signing"><ds:KeyInfo><ds:X509Data><ds:X509Certificate>${key.certificate}</ds:X509Certificate></ds:X509Data></ds:KeyInfo></md:KeyDescriptor><md:SingleSignOnService Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-Redirect" Location="https://idp.test/sso/redirect"/></md:IDPSSODescriptor></md:EntityDescriptor>`

type Ensured = { email: string; name: string; defaultRole: string }

async function setup(extra: [string, string][] = [], ensure: 'created' | 'privileged' = 'created') {
  const key = await makeTestKey()
  const values = new Map<string, string>([['method', 'saml'], ['samlAcsUrl', ACS_URL], ['samlIdpMetadata', metadataFor(key)], ...extra])
  const settings = settingsFrom(new Map([['enabled', 'true'], ['activeProfile', 'test']]), new Map([['test', values]]))
  const ensured: Ensured[] = []
  const deps: FlowDeps = {
    readSettings: async () => settings,
    env: ENV,
    now: () => SAML_NOW,
    ensure: async (input) => {
      ensured.push(input)
      return ensure
    },
    fetcher: async () => {
      const headers = new Headers({ Location: `${LOOPBACK}/auth/oauth/custom/authorize?state=NUC` })
      headers.append('Set-Cookie', 'oauth_state=NUC; Path=/; HttpOnly')
      return new Response(null, { status: 302, headers })
    },
  }
  return { key, deps, settings, ensured, profile: settings.profiles.test }
}

/** Step 1 as the browser sees it: the request ID the IdP read, the relay state and the flow cookie. */
async function begin(deps: FlowDeps) {
  const response = await startKurumsal(get('/auth/kurumsal/start'), deps)
  const url = new URL(response.headers.get('location') ?? 'http://none/')
  const xml = inflateRawSync(Buffer.from(url.searchParams.get('SAMLRequest') ?? '', 'base64')).toString()
  const flowSet = response.headers.getSetCookie().find((c) => c.startsWith(`${FLOW_COOKIE}=`)) ?? ''
  return { response, url, requestId: /ID="([^"]+)"/.exec(xml)?.[1] ?? '', relay: url.searchParams.get('RelayState') ?? '', flowCookie: cookiePair(flowSet), xml }
}

const answer = async (key: TestKey, requestId: string, extra: Partial<typeof PARAMS> = {}) =>
  encodeResponse(await buildResponse(key, { ...PARAMS, audience: SP_ID, recipient: ACS_URL, destination: ACS_URL, responseIrt: requestId, subjectIrt: requestId, nameId: 'ayse@firma.test', ...extra }, 'both'))

async function pendingOf(response: Response): Promise<string> {
  return cookiePair(response.headers.getSetCookie().find((c) => c.startsWith(`${PENDING_COOKIE}=`)) ?? '')
}

describe('SAML sign-in', () => {
  test('start: Redirect AuthnRequest for this SP, flow cookie, nucleus cookie', async () => {
    const { deps } = await setup()
    const begun = await begin(deps)
    expect(`${begun.url.origin}${begun.url.pathname}`).toBe('https://idp.test/sso/redirect')
    expect(begun.xml).toContain(`AssertionConsumerServiceURL="${ACS_URL}"`)
    expect(begun.xml).toContain(`<saml:Issuer>${SP_ID}</saml:Issuer>`)
    expect(begun.requestId.startsWith('_')).toBe(true)
    expect(begun.response.headers.getSetCookie().some((c) => c.startsWith('oauth_state=NUC'))).toBe(true)
  })

  test('happy path: ACS answers 303 to finish, finish hands a namespaced identity to nucleus', async () => {
    const { key, deps, profile, ensured } = await setup()
    const begun = await begin(deps)
    const acs = await acsKurumsal({ SAMLResponse: await answer(key, begun.requestId), RelayState: begun.relay }, deps)
    expect(acs.status).toBe(303)
    expect(acs.headers.get('location')).toBe('/auth/kurumsal/saml/finish')
    const finish = await finishKurumsal(get('/auth/kurumsal/saml/finish', `${begun.flowCookie}; ${await pendingOf(acs)}`), deps)
    const location = finish.headers.get('location') ?? ''
    expect(location.startsWith('/auth/oauth/custom/callback?code=')).toBe(true)
    expect(location.endsWith('&state=NUC')).toBe(true)
    const code = decodeURIComponent(new URL(location, 'http://x').searchParams.get('code') ?? '')
    const payload = JSON.parse((await open(code, derivedSecret(ENV, BROKER_LABEL) ?? '', SAML_NOW)) ?? '{}')
    expect(payload).toEqual({ kind: 'code', sub: `${subjectNamespace(profile, ISSUER)}:ayse@firma.test`, email: 'ayse@firma.test', name: '' })
    expect(ensured.length).toBe(0)
    expect(finish.headers.getSetCookie().every((c) => c.includes('Max-Age=0'))).toBe(true)
  })

  test('the same SAML response twice: the second is a replay', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => undefined)
    const { key, deps } = await setup()
    const begun = await begin(deps)
    const body = { SAMLResponse: await answer(key, begun.requestId) }
    expect((await acsKurumsal(body, deps)).status).toBe(303)
    expect((await acsKurumsal(body, deps)).headers.get('location')).toBe('/login?error=kurumsal_saml_replay')
    warn.mockRestore()
  })

  test('a response signed by another key is refused at the ACS', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => undefined)
    const { deps } = await setup()
    const begun = await begin(deps)
    const forged = await answer(await makeTestKey('evil.test'), begun.requestId)
    expect((await acsKurumsal({ SAMLResponse: forged }, deps)).headers.get('location')).toBe('/login?error=kurumsal_saml')
    expect((await acsKurumsal({}, deps)).headers.get('location')).toBe('/login?error=kurumsal_saml')
    warn.mockRestore()
  })

  test('finish: no flow cookie, another request ID, or a second finish are all refused', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => undefined)
    const { key, deps } = await setup()
    const first = await begin(deps)
    const second = await begin(deps)
    const acs = await acsKurumsal({ SAMLResponse: await answer(key, first.requestId), RelayState: first.relay }, deps)
    const pending = await pendingOf(acs)
    const at = (cookie: string) => finishKurumsal(get('/auth/kurumsal/saml/finish', cookie), deps)
    expect((await at(pending)).headers.get('location')).toBe('/login?error=kurumsal_state')
    expect((await at(`${second.flowCookie}; ${pending}`)).headers.get('location')).toBe('/login?error=kurumsal_state')
    expect((await at(`${first.flowCookie}; ${pending}`)).headers.get('location')?.startsWith('/auth/oauth/custom/callback')).toBe(true)
    expect((await at(`${first.flowCookie}; ${pending}`)).headers.get('location')).toBe('/login?error=kurumsal_saml_replay')
    warn.mockRestore()
  })

  test('a relay state that is not ours is refused', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => undefined)
    const { key, deps } = await setup()
    const begun = await begin(deps)
    const acs = await acsKurumsal({ SAMLResponse: await answer(key, begun.requestId), RelayState: 'other' }, deps)
    const finish = await finishKurumsal(get('/auth/kurumsal/saml/finish', `${begun.flowCookie}; ${await pendingOf(acs)}`), deps)
    expect(finish.headers.get('location')).toBe('/login?error=kurumsal_state')
    warn.mockRestore()
  })

  test('External mode opens the account after the checks, with the chosen role only', async () => {
    const { key, deps, ensured } = await setup([['userType', 'external'], ['defaultRole', 'field manager']])
    const begun = await begin(deps)
    const acs = await acsKurumsal({ SAMLResponse: await answer(key, begun.requestId) }, deps)
    expect(ensured.length).toBe(0)
    await finishKurumsal(get('/auth/kurumsal/saml/finish', `${begun.flowCookie}; ${await pendingOf(acs)}`), deps)
    expect(ensured).toEqual([{ email: 'ayse@firma.test', name: '', defaultRole: 'Field Manager' }])
  })

  test('External mode never signs in an account that holds a staff role', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => undefined)
    const { key, deps } = await setup([['userType', 'external']], 'privileged')
    const begun = await begin(deps)
    const acs = await acsKurumsal({ SAMLResponse: await answer(key, begun.requestId) }, deps)
    const finish = await finishKurumsal(get('/auth/kurumsal/saml/finish', `${begun.flowCookie}; ${await pendingOf(acs)}`), deps)
    expect(finish.headers.get('location')).toBe('/login?error=kurumsal_account_privileged')
    warn.mockRestore()
  })

  test('profile switched while the browser was at the IdP: refused, not signed in', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => undefined)
    const { key, deps, settings } = await setup()
    const begun = await begin(deps)
    const acs = await acsKurumsal({ SAMLResponse: await answer(key, begun.requestId) }, deps)
    const switched: FlowDeps = { ...deps, readSettings: async () => ({ ...settings, activeProfile: 'prod' }) }
    const finish = await finishKurumsal(get('/auth/kurumsal/saml/finish', `${begun.flowCookie}; ${await pendingOf(acs)}`), switched)
    expect(finish.headers.get('location')).toBe('/login?error=kurumsal_not_configured')
    warn.mockRestore()
  })
})
