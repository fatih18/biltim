import { type CreateNucleusServerOptions, createNucleusServer } from 'nucleus-core-ts/server'
import { withDemoSignIn } from './auth/demoSignIn'
import { applyBootFixes } from './boot'
import { closePool } from './db'
import { enforceRequestRules } from './guards/requestGuard'
import { startKeyUserSync, stopKeyUserSync } from './keyUserWorker'
import { KurumsalAdminRoutes } from './kurumsal/adminRoutes'
import { withKurumsalBroker } from './kurumsal/broker'
import { KurumsalBrokerRoutes } from './kurumsal/brokerRoutes'
import { KurumsalFlowRoutes } from './kurumsal/flowRoutes'
import { enforceKurumsalGate } from './kurumsal/gate'
import { startMailWorker, stopMailWorker } from './mail/worker'
import { startNoticeWorker, stopNoticeWorker } from './notices/worker'
import { BiltimRoutes } from './routes/biltim'
import { ReportsRoutes } from './routes/reports'
import { SsoRoutes } from './sso/status'
import { azureNotice, loadServerOptions } from './serverOptions'
import { enforceSsoGate } from './sso/gate'
import { withSecretsKey } from './sso/secretsKey'

/**
 * Biltim 5S backend.
 *
 * Everything that used to be hand-written here — generic CRUD, AuthV2, the
 * identity/authorization middlewares, claim and role seeding — now comes from
 * nucleus-core-ts and is described in config.json. What stays is what the
 * framework genuinely cannot express: the dashboard aggregates and the Excel
 * export, both raw SQL over the 5S tables.
 *
 * Since 0.10 the framework serves itself on Bun.serve and there is no Elysia to
 * mount a plugin into. The guarantee the old wiring claimed still holds and is
 * now structural rather than positional: `createNucleusServer` chains the
 * inbound guard (internal-header stripping, body ceiling) and the auth
 * middleware ahead of EVERY route it serves, a host's own included, and mounts
 * host groups AFTER its own so a colliding path fails at boot instead of
 * silently shadowing. /reports is deliberately absent from the public-route
 * list, so it stays behind that chain.
 */
const config: CreateNucleusServerOptions['config'] = {
  // config.json, with the mail defaults (no fixed provider, the AZURE_EMAIL_* fallback switch) set (see serverOptions.ts).
  // ...and the master key of the encrypted credential store (Microsoft sign-in values), see sso/secretsKey.ts.
  // ...and the demo sign-in for screen tests, on only where DEMO_SIGN_IN_SECRET is set (never live), see auth/demoSignIn.ts.
  // ...and nucleus's `custom` OAuth provider aimed at our own broker for the corporate (Keycloak) sign-in, see kurumsal/broker.ts.
  options: withKurumsalBroker(
    withDemoSignIn(withSecretsKey(loadServerOptions('./config.json'), process.env), process.env),
    process.env,
  ),
  schema: './src/drizzle/schema.ts',
  relations: './src/drizzle/relations.ts',
  // The whole API description, open without a session (nucleus lists /docs as public): not on a production server.
  swagger: { path: '/docs', enabled: process.env.NODE_ENV !== 'production' },
}

async function main() {
  const port = Number(process.env.PORT) || 1002
  const mailWarning = azureNotice(process.env)
  if (mailWarning) console.warn(mailWarning)

  await createNucleusServer({
    config,
    port,
    routes: [ReportsRoutes, BiltimRoutes, SsoRoutes, KurumsalFlowRoutes, KurumsalBrokerRoutes, KurumsalAdminRoutes],
    /*
     * The 5S rules that the screens enforce and the API did not.
     *
     * Measured before this existed: PUT /fiveSFindings/<id> {"status":"closed"}
     * answered 200 and closed a finding with no "after" photo, and five
     * consecutive date changes on one plan all answered 200 against a cap of
     * two. Nucleus chains this ahead of its own guard, so it reaches the
     * generated CRUD routes a host route could not.
     */
    // Microsoft sign-in stays closed until its four values are set (sso/gate.ts); nucleus's raw corporate
    // OAuth route answers only our own broker call (kurumsal/gate.ts); then the 5S rules.
    onRequest: async ({ request, body, query }) =>
      (await enforceSsoGate(request)) ??
      (await enforceKurumsalGate(request)) ??
      enforceRequestRules({ request, body, query }),
    // Our own pg pool is separate from the framework's; without this it leaked
    // on every restart. `onStop` runs after nucleus's own teardown steps.
    onStop: [stopMailWorker, stopNoticeWorker, stopKeyUserSync, closePool],
  })

  // After the server is up, so the framework's schema push has run first.
  await applyBootFixes()

  // Merkez Ekip holders keep the derived godmin role in step with their assignment (keyUsers.ts).
  startKeyUserSync()

  // Plan mails (R70, R63): sent by this worker alone, never by the request that created or completed a plan.
  startMailWorker()

  // The same two events as in-app bell notices (R70, R63): no mail provider needed, so nobody waits for a mailbox.
  startNoticeWorker()

  console.log(`\n✅ Biltim API listening on http://localhost:${port}`)
  if (config.swagger?.enabled) console.log(`📘 Docs: http://localhost:${port}/docs`)
  console.log(`💚 Health: http://localhost:${port}/health\n`)
}

main()
