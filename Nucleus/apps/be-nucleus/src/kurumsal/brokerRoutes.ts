import { createHash } from 'node:crypto'
import { Type as t } from '@sinclair/typebox'
import { type RouteGroup, defineRoute } from 'nucleus-core-ts/server'
import type { Env } from '../serverOptions'
import { BROKER_CLIENT_ID } from './broker'
import { BROKER_LABEL, BROKER_SECRET_LABEL, derivedSecret, open, sameText, seal } from './seal'

/**
 * The two endpoints nucleus's `custom` OAuth provider calls on this server, server to server
 * (steps 3 and 4 of the flow). They only repeat what flow.ts already verified at the IdP: the
 * sealed code is the proof, so they hold no state beyond the set of codes already spent.
 */

export type BrokerDeps = { env: Env; now: () => number }

const defaultDeps = (): BrokerDeps => ({ env: process.env, now: () => Math.floor(Date.now() / 1000) })

const ACCESS_TTL_SECONDS = 60

/** SHA-256 of a spent code -> epoch second it stops being openable anyway; pruned on every call. */
const spentCodes = new Map<string, number>()

export function clearSpentCodes(): undefined {
  spentCodes.clear()
}

type TokenForm = { code?: string; client_id?: string; client_secret?: string; redirect_uri?: string; grant_type?: string }

type Identity = { sub: string; email: string; name: string }

/** The identity inside a sealed payload of the given kind, or null. */
function identityOf(json: string | null, kind: string): Identity | null {
  if (json === null) return null
  try {
    const parsed: { kind?: string; sub?: string; email?: string; name?: string } = JSON.parse(json)
    if (parsed.kind !== kind || !parsed.sub || !parsed.email) return null
    return { sub: parsed.sub, email: parsed.email, name: parsed.name ?? '' }
  } catch {
    return null
  }
}

/** Step 3: nucleus trades the sealed code for a short-lived access token. */
export async function brokerToken(form: TokenForm | undefined, deps: BrokerDeps = defaultDeps()): Promise<Response> {
  const secret = derivedSecret(deps.env, BROKER_SECRET_LABEL)
  const sealKey = derivedSecret(deps.env, BROKER_LABEL)
  const clientOk = form?.client_id === BROKER_CLIENT_ID && !!secret && sameText(form.client_secret ?? '', secret)
  if (!clientOk || !sealKey) return Response.json({ error: 'invalid_client' }, { status: 401 })

  const now = deps.now()
  for (const [hash, expires] of spentCodes) if (expires <= now) spentCodes.delete(hash)
  const code = form?.code ?? ''
  const identity = identityOf(await open(code, sealKey, now), 'code')
  const hash = createHash('sha256').update(code).digest('hex')
  if (!identity || spentCodes.has(hash)) return Response.json({ error: 'invalid_grant' }, { status: 400 })
  spentCodes.set(hash, now + ACCESS_TTL_SECONDS * 2)

  const accessToken = await seal(JSON.stringify({ kind: 'access', ...identity }), sealKey, ACCESS_TTL_SECONDS, now)
  return Response.json({ access_token: accessToken, token_type: 'Bearer', expires_in: ACCESS_TTL_SECONDS })
}

/**
 * Step 4: nucleus asks who the access token belongs to.
 * `email_verified` is always true: this host already applied the panel's verification rule
 * (profile.ts) before it sealed the code, and nucleus matches by e-mail only when it is true.
 */
export async function brokerUserinfo(authorization: string | null, deps: BrokerDeps = defaultDeps()): Promise<Response> {
  const sealKey = derivedSecret(deps.env, BROKER_LABEL)
  const token = /^Bearer (\S+)$/.exec(authorization ?? '')?.[1]
  const identity = sealKey && token ? identityOf(await open(token, sealKey, deps.now()), 'access') : null
  if (!identity) return Response.json({ error: 'invalid_token' }, { status: 401 })
  return Response.json({ sub: identity.sub, email: identity.email, email_verified: true, name: identity.name })
}

const tokenRoute = defineRoute({
  method: 'POST',
  path: '/broker/token',
  isPublic: true,
  body: t.Object({
    code: t.Optional(t.String()),
    client_id: t.Optional(t.String()),
    client_secret: t.Optional(t.String()),
    redirect_uri: t.Optional(t.String()),
    grant_type: t.Optional(t.String()),
  }),
  detail: { tags: ['Biltim'], summary: 'Internal: token endpoint of the corporate sign-in broker' },
  handler: ({ body }) => brokerToken(body),
})

const userinfoRoute = defineRoute({
  method: 'GET',
  path: '/broker/userinfo',
  isPublic: true,
  detail: { tags: ['Biltim'], summary: 'Internal: userinfo endpoint of the corporate sign-in broker' },
  handler: ({ request }) => brokerUserinfo(request.headers.get('authorization')),
})

export const KurumsalBrokerRoutes: RouteGroup = { prefix: '/auth/kurumsal', routes: [tokenRoute, userinfoRoute] }
