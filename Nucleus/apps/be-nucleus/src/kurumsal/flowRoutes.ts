import { Type as t } from '@sinclair/typebox'
import { type RouteGroup, defineRoute } from 'nucleus-core-ts/server'
import { callbackKurumsal, defaultFlowDeps, startKurumsal } from './flow'
import { acsKurumsal, finishKurumsal } from './samlFlow'

/** A browser redirect answers with a Response; nucleus passes it through untouched. */
const startRoute = defineRoute({
  method: 'GET',
  path: '/start',
  isPublic: true,
  detail: { tags: ['Biltim'], summary: 'Start the corporate sign-in (redirects to the IdP)' },
  handler: ({ request }) => startKurumsal(request),
})

const callbackRoute = defineRoute({
  method: 'GET',
  path: '/callback',
  isPublic: true,
  // Every parameter an IdP may send; an undeclared one is dropped by the router.
  query: t.Object({
    code: t.Optional(t.String()),
    state: t.Optional(t.String()),
    error: t.Optional(t.String()),
    error_description: t.Optional(t.String()),
    session_state: t.Optional(t.String()),
    iss: t.Optional(t.String()),
  }),
  detail: { tags: ['Biltim'], summary: 'Corporate sign-in callback (redirects into nucleus)' },
  handler: ({ request }) => callbackKurumsal(request),
})

const acsRoute = defineRoute({
  method: 'POST',
  path: '/saml/acs',
  isPublic: true,
  body: t.Object({ SAMLResponse: t.Optional(t.String()), RelayState: t.Optional(t.String()) }),
  detail: { tags: ['Biltim'], summary: 'SAML assertion consumer service (the IdP posts the response here)' },
  handler: ({ body }) => acsKurumsal(body, defaultFlowDeps()),
})

const finishRoute = defineRoute({
  method: 'GET',
  path: '/saml/finish',
  isPublic: true,
  detail: { tags: ['Biltim'], summary: 'SAML sign-in, last step (redirects into nucleus)' },
  handler: ({ request }) => finishKurumsal(request, defaultFlowDeps()),
})

export const KurumsalFlowRoutes: RouteGroup = {
  prefix: '/auth/kurumsal',
  routes: [startRoute, callbackRoute, acsRoute, finishRoute],
}
