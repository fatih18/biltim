import { readFileSync } from 'node:fs'
import type { CreateNucleusServerOptions } from 'nucleus-core-ts/server'

/**
 * config.json as nucleus gets it, with the mail defaults the file cannot hold (customer notes R63
 * and R70, the plan mails).
 *
 * Since nucleus-core-ts 0.10.322 the mail provider is chosen LIVE: the godmin enters the account on
 * the Entegrasyonlar screen, nucleus keeps it encrypted in `main.nucleus_secrets` and reads
 * `email.provider` and `email.<provider>.enabled` from there on every send (`activeEmailProvider`).
 * No restart, no server access. The `AZURE_EMAIL_*` environment variables still work as a fallback
 * layer under the panel, the way `AZURE_AD_*` does for the Microsoft sign-in.
 *
 * Two things the file must not say, and this module makes sure of both at boot:
 *  - `email.provider`. nucleus answers a provider the options name literally even when its switch is
 *    off (`resolvedOptions.email.provider === declared`), so the panel's "Gönderimi kapat" could not
 *    stop it, and an install with no values would build the Azure client on every "can mail go out?"
 *    question and log `No connection string provided` each time. The panel names the provider.
 *  - `email.azure.enabled: true` while the environment holds no Azure values. The flag is only the
 *    default the panel's own switch overrides; it is on exactly when the environment is complete.
 *
 * The sender's name defaults to "Biltim 5S" for both providers the screen offers (Azure and SMTP);
 * nucleus would otherwise say "Nucleus". A name entered on the screen wins over it.
 */

/** What createNucleusServer takes as `config.options` once it is an object. */
export type ServerOptions = Exclude<CreateNucleusServerOptions['config']['options'], string>

type EmailOptions = NonNullable<ServerOptions['email']>

export type Env = Record<string, string | undefined>

/** Without these two the framework cannot build the client from the environment (`AzureEmailService.initialize`). */
export const AZURE_REQUIRED: readonly string[] = ['AZURE_EMAIL_CONNECTION_STRING', 'AZURE_EMAIL_SENDER_ADDRESS']

/** Read when present. */
export const AZURE_OPTIONAL: readonly string[] = ['AZURE_EMAIL_FROM_NAME']

/** The sender's name when neither the screen nor `AZURE_EMAIL_FROM_NAME` gives one; nucleus itself would say "Nucleus". */
export const DEFAULT_FROM_NAME = 'Biltim 5S'

const filled = (env: Env, name: string): boolean => (env[name] ?? '').trim() !== ''

export type AzureState = {
  /** Connection string and sender address are both there: the environment alone can switch Azure on. */
  ready: boolean
  /** Some AZURE_EMAIL_* value is set. */
  touched: boolean
  /** The required names that are empty. */
  missing: string[]
}

export function azureState(env: Env): AzureState {
  const missing = AZURE_REQUIRED.filter((name) => !filled(env, name))
  return {
    ready: missing.length === 0,
    touched: [...AZURE_REQUIRED, ...AZURE_OPTIONAL].some((name) => filled(env, name)),
    missing,
  }
}

/**
 * The one boot line for a half-filled environment, so "I set the connection string and nothing happens" has an
 * answer in the log. An install with every AZURE_EMAIL_* empty gets no line: mail is then set on the screen.
 */
export function azureNotice(env: Env): string | null {
  const state = azureState(env)
  if (state.ready || !state.touched) return null
  return `[mail] AZURE_EMAIL_* eksik: ${state.missing.join(', ')} boş. Ortam değişkenlerinden Azure açılmaz; e-posta Entegrasyonlar ekranından da girilebilir`
}

/** The options with the mail defaults decided from `env`; the options passed in are not changed. */
export function withMailDefaults(options: ServerOptions, env: Env): ServerOptions {
  const email: EmailOptions = { ...(options.email ?? {}) }
  delete email.provider
  const fromName = filled(env, 'AZURE_EMAIL_FROM_NAME') ? undefined : DEFAULT_FROM_NAME
  if (email.azure) {
    email.azure = {
      ...email.azure,
      enabled: azureState(env).ready,
      ...(fromName ? { from_name: fromName } : {}),
    }
  }
  email.smtp = { from_name: DEFAULT_FROM_NAME, ...(email.smtp ?? {}) }
  return { ...options, email }
}

/** A JSON value, the widest thing `JSON.parse` can hand back. */
type Json = string | number | boolean | null | Json[] | { [key: string]: Json }

type JsonObject = { [key: string]: Json }

function isJsonObject(value: Json | undefined): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Whether a parsed object can be read as nucleus options: the part this file touches, the `email`
 * block and its provider blocks, must be objects where they exist. The rest of the file is nucleus's
 * own to validate at boot; checking it here would only copy its rules.
 */
export function isServerOptions(value: object): value is ServerOptions {
  const email: Json | undefined = Reflect.get(value, 'email')
  if (email === undefined) return true
  if (!isJsonObject(email)) return false
  return ['azure', 'smtp'].every((name) => email[name] === undefined || isJsonObject(email[name]))
}

/** The file as it stands, read the way nucleus reads a path and checked with `isServerOptions`; throws when it is not options. */
export function readServerOptions(path: string): ServerOptions {
  const parsed: Json = JSON.parse(readFileSync(path, 'utf-8'))
  if (!isJsonObject(parsed) || !isServerOptions(parsed)) {
    throw new Error(`${path} is not a nucleus options object: a JSON object whose "email", "email.azure" and "email.smtp" are objects`)
  }
  return parsed
}

/** Reads config.json from the working directory the way nucleus does for a path, then applies `withMailDefaults`. */
export function loadServerOptions(path: string, env: Env = process.env): ServerOptions {
  return withMailDefaults(readServerOptions(path), env)
}
