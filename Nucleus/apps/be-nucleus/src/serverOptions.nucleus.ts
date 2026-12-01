import type { ServerOptions } from './serverOptions'

/**
 * nucleus-core-ts 0.10.322 decisions that `serverOptions.ts` relies on, copied from
 * `src/Nucleus/index.ts` (nucleus-core `fd2d54b8`, `activeEmailProvider` and `emailProviderOn`) so a
 * test can prove the defaults against them. Used by the tests only; the server never imports this file.
 */

/**
 * `resolveCredential` without a stored value: a config value is the NAME of an environment variable;
 * the variable's value wins when it is not empty, a name that is not set resolves to nothing, and a
 * value that is not shaped like a name is a literal.
 */
export function resolveLikeNucleus(env: Record<string, string>, configValue: string | undefined): string | undefined {
  if (!configValue) return undefined
  const fromEnv = env[configValue]
  if (fromEnv) return fromEnv
  return /^[A-Z][A-Z0-9_]{2,}$/.test(configValue) ? undefined : configValue
}

export type ProviderName = 'azure' | 'gmail' | 'smtp'

const ORDER: readonly ProviderName[] = ['azure', 'gmail', 'smtp']

/** What the Entegrasyonlar screen has stored: `email.provider` and the `email.<provider>.enabled` switches. */
export type PanelMail = { provider?: string; enabled?: Partial<Record<ProviderName, boolean>> }

/**
 * `activeEmailProvider`: a declared provider (stored, else the options' literal) serves when its switch
 * is on, OR when the options name it literally, switch or not; otherwise the first switched-on one in
 * the order azure, gmail, smtp; else none. A stored switch overrides the options' `enabled`.
 */
export function activeProviderLikeNucleus(options: ServerOptions, panel: PanelMail = {}): ProviderName | null {
  const on = (name: ProviderName): boolean => panel.enabled?.[name] ?? options.email?.[name]?.enabled === true
  const declared = panel.provider ?? resolveLikeNucleus({}, options.email?.provider)
  if (declared === 'azure' || declared === 'gmail' || declared === 'smtp') {
    return on(declared) || options.email?.provider === declared ? declared : null
  }
  return ORDER.find(on) ?? null
}
