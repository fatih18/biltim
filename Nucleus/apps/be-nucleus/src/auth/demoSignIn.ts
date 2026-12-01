import type { Env, ServerOptions } from '../serverOptions'

/**
 * `authentication.demoSignIn` (nucleus): signs an active `@demo.test` account in from a signed,
 * single-use, short-lived link (`/demo-sign-in?token=…`), so screen tests (Kadraj) never type a
 * password. DEVELOPMENT ONLY: it is on exactly when the server's environment has
 * `DEMO_SIGN_IN_SECRET`, which the live server (`bltm-5s`) never has. Off, `POST /auth/demo-sign-in`
 * does not exist (404). config.json keeps `enabled: false`, so nothing turns it on by accident.
 */

export const DEMO_SIGN_IN_SECRET = 'DEMO_SIGN_IN_SECRET'

export const DEMO_EMAIL_DOMAIN = 'demo.test'

export function demoSignInEnabled(env: Env): boolean {
  return (env[DEMO_SIGN_IN_SECRET] ?? '').trim() !== ''
}

/** The options with the demo sign-in switched on when, and only when, the secret is set. */
export function withDemoSignIn(options: ServerOptions, env: Env): ServerOptions {
  const authentication = options.authentication
  if (!authentication) return options
  return {
    ...options,
    authentication: {
      ...authentication,
      demoSignIn: {
        ...authentication.demoSignIn,
        enabled: demoSignInEnabled(env),
        secret: DEMO_SIGN_IN_SECRET,
        emailDomain: DEMO_EMAIL_DOMAIN,
      },
    },
  }
}
