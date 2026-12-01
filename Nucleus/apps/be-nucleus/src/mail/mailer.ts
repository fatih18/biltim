import { realpathSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import type { MailProvider } from './types'

/**
 * Whether the package a mail provider needs can be loaded the way nucleus loads it.
 *
 * nucleus builds each provider's client with a `require` inside its own code, lazily, on the first
 * "can mail go out?" question: Azure Communication Services needs `@azure/communication-email` (an
 * optional dependency of nucleus-core-ts, in bun.lock), SMTP needs `nodemailer` and Gmail `googleapis`
 * (optional peers, which the install has to list itself).
 *
 * The lookup starts from the framework's own folder, not from this file. bun's isolated install
 * keeps a dependency of nucleus-core-ts next to nucleus-core-ts and does NOT link it into the
 * backend's node_modules, so `require.resolve` from here can fail while nucleus loads it fine
 * (measured). Asking from where nucleus asks gives the answer that matters.
 *
 * Without the package nucleus answers no to every "can mail go out?" question. The status route
 * reports this separately so the line on Ana Veri Yonetimi says which package is missing instead of
 * "values not entered".
 */

/** The package each provider loads. */
export const MAIL_PACKAGES: Record<MailProvider, string> = {
  azure: '@azure/communication-email',
  smtp: 'nodemailer',
  gmail: 'googleapis',
}

/** What nucleus's own `require` is anchored to: its server entry. */
const FRAMEWORK_ENTRY = 'nucleus-core-ts/server'

/** Turns a package name into a path, and throws when the package is not installed (what `require.resolve` does). */
export type ResolvePackage = (name: string) => string

/** The framework entry as a real path, symlinks followed: an isolated install reaches it through a link. */
const frameworkEntryPath = (): string => realpathSync(fileURLToPath(import.meta.resolve(FRAMEWORK_ENTRY)))

const resolveFromFramework: ResolvePackage = (name) => createRequire(frameworkEntryPath()).resolve(name)

/** True when `name` resolves from where nucleus loads it; `resolve` is injectable for tests. */
export function isPackageInstalled(name: string, resolve: ResolvePackage = resolveFromFramework): boolean {
  try {
    resolve(name)
    return true
  } catch {
    return false
  }
}
