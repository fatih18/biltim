import type { Env, ServerOptions } from '../serverOptions'
import { BROKER_SECRET_LABEL, derivedSecret } from './seal'

/**
 * The broker that lets nucleus open the session for a corporate OIDC sign-in.
 *
 * nucleus's built-in `custom` OAuth provider cannot talk to the customer's IdP directly (it takes
 * its URLs only at boot, validates no id_token and stores the whole userinfo answer). So the host
 * runs OIDC itself (flow.ts) and nucleus's `custom` provider is pointed at two small loopback
 * endpoints of this very server (brokerRoutes.ts). nucleus then matches the user and sets the same
 * cookies as the Microsoft sign-in. Nobody ever visits the broker's authorize URL.
 */

/** The client ID nucleus presents to the broker's token endpoint. */
export const BROKER_CLIENT_ID = 'biltim-kurumsal'

/** The header that lets the host's own call through the gate on `/auth/oauth/custom` (gate.ts). */
export const BROKER_HEADER = 'x-kurumsal-broker'

/** Every route of the flow and the broker is reachable without a session: it is how one gets a session. */
export const KURUMSAL_PUBLIC_PATHS = [
  'GET /auth/kurumsal/start',
  'GET /auth/kurumsal/callback',
  'POST /auth/kurumsal/saml/acs',
  'GET /auth/kurumsal/saml/finish',
  'POST /auth/kurumsal/broker/token',
  'GET /auth/kurumsal/broker/userinfo',
]

/** This server on the loopback interface, the same port rule as index.ts. */
export function loopbackOrigin(env: Env): string {
  return `http://127.0.0.1:${Number(env.PORT) || 1002}`
}

/**
 * The options with nucleus's `custom` provider aimed at the broker and the flow's paths public.
 * Unchanged when the broker secret cannot be derived (no SESSION_TOKEN_SECRET) or the options have
 * no OAuth block. The Microsoft provider and everything else stay as they are; the input is not mutated.
 */
export function withKurumsalBroker(options: ServerOptions, env: Env): ServerOptions {
  const secret = derivedSecret(env, BROKER_SECRET_LABEL)
  const authentication = options.authentication
  const oauth = authentication?.oauth
  if (secret === undefined || !authentication || !oauth) return options
  const base = loopbackOrigin(env)
  const publicPaths = options.authorization?.publicPaths ?? []
  return {
    ...options,
    authentication: {
      ...authentication,
      oauth: {
        ...oauth,
        providers: {
          ...oauth.providers,
          custom: {
            clientId: BROKER_CLIENT_ID,
            clientSecret: secret,
            redirectUri: `${base}/auth/kurumsal/broker/return`,
            authorizationUrl: `${base}/auth/kurumsal/broker/authorize`,
            tokenUrl: `${base}/auth/kurumsal/broker/token`,
            userInfoUrl: `${base}/auth/kurumsal/broker/userinfo`,
          },
        },
      },
    },
    authorization: {
      ...options.authorization,
      publicPaths: [...publicPaths, ...KURUMSAL_PUBLIC_PATHS.filter((path) => !publicPaths.includes(path))],
    },
  }
}
