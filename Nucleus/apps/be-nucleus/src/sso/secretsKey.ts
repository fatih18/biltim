import { createHmac } from 'node:crypto'
import type { Env, ServerOptions } from '../serverOptions'

/**
 * The master key of nucleus's credential store (`secrets.encryptionKey`).
 *
 * The store keeps every value the godmin enters (the Microsoft client secret above all)
 * AES-256-GCM encrypted in `main.nucleus_secrets`; this key is what decrypts it, so it can never
 * live in the database itself. config.json names `NUCLEUS_SECRETS_KEY`. When the server's `.env`
 * has it, that is used as it is.
 *
 * When it does not, the key is derived from `SESSION_TOKEN_SECRET`, a value every install already
 * has and that never leaves the server. Asking for a new line in the live `.env` means typing it
 * into the PSM terminal, whose keyboard mangles exactly the characters a key is made of. The
 * derivation is one-way (HMAC-SHA256 with a fixed label), so the key reveals nothing about the
 * session secret, and a database dump alone decrypts nothing.
 *
 * Consequence to know: changing `SESSION_TOKEN_SECRET` (or setting `NUCLEUS_SECRETS_KEY` later)
 * makes the stored values unreadable. Since nucleus 0.10.363 nothing new can be saved then either
 * (409, so a wrong key never overwrites good values): put the old key back, or delete the rows of
 * `main.nucleus_secrets` and enter the values again on the settings screen.
 * With neither variable set nothing is derived and nucleus reports the store as disabled.
 */

const LABEL = 'biltim-secrets-v1'

const filled = (value: string | undefined): value is string => (value ?? '').trim() !== ''

export function secretsKeyFrom(env: Env): string | undefined {
  const explicit = env.NUCLEUS_SECRETS_KEY
  if (filled(explicit)) return explicit
  const session = env.SESSION_TOKEN_SECRET
  if (!filled(session)) return undefined
  return createHmac('sha256', session).update(LABEL).digest('hex')
}

/** The options with `secrets.encryptionKey` resolved; options without a `secrets` block are returned as they are. */
export function withSecretsKey(options: ServerOptions, env: Env): ServerOptions {
  const secrets = options.secrets
  if (!secrets) return options
  const key = secretsKeyFrom(env)
  if (!key) return options
  return { ...options, secrets: { ...secrets, encryptionKey: key } }
}
