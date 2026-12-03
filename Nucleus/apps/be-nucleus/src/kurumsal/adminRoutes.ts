import { Type as t } from '@sinclair/typebox'
import { type RouteGroup, defineRoute } from 'nucleus-core-ts/server'
import { type AdminDeps, type AdminOutcome, defaultAdminDeps, done, gate, profileFor, refusal, reply } from './adminDeps'
import { kurumsalIdpMetadata, kurumsalTest } from './adminTest'
import { settingsView } from './adminView'
import { ID_COOKIE, clearIdCookie, cookieOf } from './cookies'
import { idpLogout } from './oidc/idp'
import { returnAddress } from './profile'
import { buildSpMetadata } from './saml/metadata'
import { ID_LABEL, derivedSecret, open } from './seal'
import { activeProfile } from './settings'

export async function kurumsalSettings(userId: string | null, deps: AdminDeps = defaultAdminDeps()): Promise<AdminOutcome> {
  const checked = await gate(userId, deps.read, true)
  if ('refusal' in checked) return checked.refusal
  return done(settingsView(await deps.readStore()))
}

/** The SP metadata file of one environment, as XML text; 404 until the entity ID and the ACS address are known. */
export async function kurumsalSpMetadata(userId: string | null, named: string | undefined, deps: AdminDeps = defaultAdminDeps()): Promise<Response> {
  const checked = await gate(userId, deps.read, true)
  if ('refusal' in checked) return reply(checked.refusal)
  const profile = profileFor(await deps.readStore(), named)
  if (profile.samlEntityId === '' || profile.samlAcsUrl === '') return reply(refusal(404, 'Önce ACS adresini kaydedin.'))
  const xml = buildSpMetadata({ entityId: profile.samlEntityId, acsUrl: profile.samlAcsUrl })
  const headers = { 'content-type': 'application/xml', 'content-disposition': `attachment; filename="biltim-5s-sp-metadata-${profile.id}.xml"` }
  return new Response(xml, { headers })
}

/** Signs the user out at the IdP when the browser holds an id cookie (OIDC only); the cookie is cleared in every case. */
export async function kurumsalLogout(request: Request, deps: AdminDeps = defaultAdminDeps()): Promise<AdminOutcome> {
  const checked = await gate(request.headers.get('x-user-id'), deps.read, false)
  if ('refusal' in checked) return checked.refusal
  const profile = activeProfile((await deps.readStore()).settings)
  const clear = [clearIdCookie(returnAddress(profile))]
  const secret = derivedSecret(deps.env, ID_LABEL)
  const cookie = cookieOf(request, ID_COOKIE)
  const idToken = cookie && secret ? await open(cookie, secret, deps.now()) : null
  if (!idToken || !profile.logoutUrl) return done({ idp: 'none' }, clear)
  const result = await idpLogout({ logoutUrl: profile.logoutUrl, idToken, clientId: profile.clientId, clientSecret: profile.clientSecret }, deps.fetcher)
  if (result.ok) return done({ idp: 'done' }, clear)
  console.warn(`[kurumsal] ${result.code}: ${result.detail}`)
  return done({ idp: 'failed' }, clear)
}

const userOf = (request: Request): string | null => request.headers.get('x-user-id')

const settingsRoute = defineRoute({
  method: 'GET',
  path: '/kurumsal/settings',
  detail: { tags: ['Biltim'], summary: 'Corporate sign-in settings and readiness (Merkez Ekip)' },
  handler: async ({ request }) => reply(await kurumsalSettings(userOf(request))),
})

const testRoute = defineRoute({
  method: 'POST',
  path: '/kurumsal/test',
  body: t.Object({
    profile: t.Optional(t.String()),
    issuer: t.Optional(t.String()),
    authorizationUrl: t.Optional(t.String()),
    tokenUrl: t.Optional(t.String()),
    jwksUrl: t.Optional(t.String()),
  }),
  detail: { tags: ['Biltim'], summary: 'Test one environment: OIDC discovery and keys, or the stored SAML metadata (Merkez Ekip)' },
  handler: async ({ request, body }) => reply(await kurumsalTest(userOf(request), body, defaultAdminDeps())),
})

const idpMetadataRoute = defineRoute({
  method: 'POST',
  path: '/kurumsal/saml/idp-metadata',
  body: t.Object({ xml: t.Optional(t.String()), url: t.Optional(t.String()) }),
  detail: { tags: ['Biltim'], summary: 'Read pasted or fetched SAML IdP metadata without storing it (Merkez Ekip)' },
  handler: async ({ request, body }) => reply(await kurumsalIdpMetadata(userOf(request), body, defaultAdminDeps())),
})

const spMetadataRoute = defineRoute({
  method: 'GET',
  path: '/kurumsal/saml/sp-metadata',
  query: t.Object({ profile: t.Optional(t.String()) }),
  detail: { tags: ['Biltim'], summary: 'Download the SP metadata of an environment (Merkez Ekip)' },
  handler: ({ request, query }) => kurumsalSpMetadata(userOf(request), query?.profile),
})

const logoutRoute = defineRoute({
  method: 'POST',
  path: '/kurumsal/logout',
  detail: { tags: ['Biltim'], summary: 'Sign out at the corporate IdP and drop its cookie (any signed-in user)' },
  handler: async ({ request }) => reply(await kurumsalLogout(request)),
})

export const KurumsalAdminRoutes: RouteGroup = {
  prefix: '/biltim',
  routes: [settingsRoute, testRoute, idpMetadataRoute, spMetadataRoute, logoutRoute],
}
