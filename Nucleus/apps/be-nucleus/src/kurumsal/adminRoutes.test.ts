import { beforeEach, describe, expect, test } from 'bun:test'
import type { Sql } from '../db'
import type { AdminDeps } from './adminDeps'
import { kurumsalLogout, kurumsalSettings } from './adminRoutes'
import { kurumsalTest } from './adminTest'
import { ID_COOKIE } from './cookies'
import { readKurumsalStore } from './secretsRead'
import { ID_LABEL, derivedSecret, seal } from './seal'
import type { TestIdp } from './oidc/testKit'
import { ENV, NOW, freshIdp, resetCaches, settingsFor } from './testSupport'

beforeEach(resetCaches)

/** A database with one user who holds the given roles. */
const dbWith = (roles: string[], isGod = false): Sql => async (text) => {
  if (text.includes('from main.users')) return [{ is_god: isGod }]
  return roles.map((name) => ({ name }))
}
const nobody: Sql = async () => []

function depsFor(idp: TestIdp, read: Sql, fetcher = idp.fetcher): AdminDeps {
  return {
    read,
    fetcher,
    env: ENV,
    now: () => NOW,
    readStore: async () => ({ settings: settingsFor(idp), globalFields: [], profileFields: { test: [], preprod: [], prod: [] }, storeAvailable: true }),
  }
}

describe('kurumsalSettings', () => {
  test('401 without a session, 403 for others, 200 for Merkez Ekip', async () => {
    const idp = await freshIdp()
    expect((await kurumsalSettings(null, depsFor(idp, nobody))).status).toBe(401)
    expect((await kurumsalSettings('u1', depsFor(idp, nobody))).status).toBe(401)
    const other = await kurumsalSettings('u1', depsFor(idp, dbWith(['auditor'])))
    expect(other.status).toBe(403)
    expect(other.body.message).toContain('Merkez Ekip')
    const ok = await kurumsalSettings('u1', depsFor(idp, dbWith(['content manager core team'])))
    expect(ok.status).toBe(200)
    expect(ok.body.data).toMatchObject({ ready: true, enabled: true, activeProfile: 'test', paths: { callback: '/auth/kurumsal/callback', acs: '/auth/kurumsal/saml/acs' } })
  })

  test('the client secret never leaves', async () => {
    const idp = await freshIdp()
    const read: Sql = async (text) =>
      text.includes('nucleus_secrets') ? [] : dbWith(['content manager core team'])(text, [])
    const store = async () => ({ ...(await readKurumsalStore({ read, env: ENV })), settings: settingsFor(idp) })
    const outcome = await kurumsalSettings('u1', { ...depsFor(idp, dbWith([], true)), readStore: store })
    expect(JSON.stringify(outcome.body)).not.toContain(idp.clientSecret)
    expect(outcome.status).toBe(200)
  })
})

describe('kurumsalTest', () => {
  const key = dbWith(['content manager core team'])

  test('discovery and keys ok', async () => {
    const idp = await freshIdp()
    const outcome = await kurumsalTest('u1', {}, depsFor(idp, key))
    expect(outcome.body.data).toMatchObject({ ok: true, code: 'ok', signingKeys: 1, issuer: idp.issuer, tokenEndpoint: idp.tokenUrl })
  })

  test('unreachable: ok false, still HTTP 200', async () => {
    const idp = await freshIdp()
    const down = async () => new Response('down', { status: 503 })
    const outcome = await kurumsalTest('u1', {}, depsFor(idp, key, down))
    expect(outcome.status).toBe(200)
    expect(outcome.body.data).toMatchObject({ ok: false, code: 'discovery_unreachable', signingKeys: 0 })
  })

  test('zero signing keys: ok false', async () => {
    const idp = await freshIdp()
    const empty: typeof idp.fetcher = async (input, init) =>
      input === idp.jwksUrl ? Response.json({ keys: [] }) : idp.fetcher(input, init)
    const outcome = await kurumsalTest('u1', {}, depsFor(idp, key, empty))
    expect(outcome.body.data).toMatchObject({ ok: false, signingKeys: 0 })
  })

  test('a typed issuer wins over the stored one; others are refused', async () => {
    const stored = await freshIdp()
    const typed = await freshIdp()
    const outcome = await kurumsalTest('u1', { issuer: typed.issuer }, depsFor(stored, key, typed.fetcher))
    expect(outcome.body.data).toMatchObject({ ok: true, issuer: typed.issuer })
    expect((await kurumsalTest('u1', {}, depsFor(stored, dbWith(['auditor'])))).status).toBe(403)
  })
})

describe('kurumsalLogout', () => {
  const user = dbWith(['auditor'])
  const withCookie = async (idp: TestIdp, token: string) => {
    const sealed = await seal(token, derivedSecret(ENV, ID_LABEL) ?? '', 600, NOW)
    return new Request('http://5s.test/biltim/kurumsal/logout', { method: 'POST', headers: { 'x-user-id': 'u1', cookie: `${ID_COOKIE}=${sealed}` } })
  }

  test('no cookie: idp none, cookie cleared; no session: 401', async () => {
    const idp = await freshIdp()
    const request = new Request('http://5s.test/x', { headers: { 'x-user-id': 'u1' } })
    const outcome = await kurumsalLogout(request, depsFor(idp, user))
    expect(outcome.body.data).toEqual({ idp: 'none' })
    expect(outcome.cookies[0]).toContain('Max-Age=0')
    expect((await kurumsalLogout(new Request('http://5s.test/x'), depsFor(idp, user))).status).toBe(401)
  })

  test('with a cookie: the IdP is told and the answer is done', async () => {
    const idp = await freshIdp()
    const outcome = await kurumsalLogout(await withCookie(idp, 'the.id.token'), depsFor(idp, user))
    expect(outcome.body.data).toEqual({ idp: 'done' })
    expect(outcome.cookies[0]).toContain(`${ID_COOKIE}=;`)
    expect(idp.logoutBodies[0]).toContain('id_token_hint=the.id.token')
  })

  test('an IdP failure is reported as failed and the cookie is still cleared', async () => {
    const idp = await freshIdp()
    const broken = async () => new Response('boom', { status: 500 })
    const outcome = await kurumsalLogout(await withCookie(idp, 'the.id.token'), depsFor(idp, user, broken))
    expect(outcome.status).toBe(200)
    expect(outcome.body.data).toEqual({ idp: 'failed' })
    expect(outcome.cookies[0]).toContain('Max-Age=0')
  })
})
