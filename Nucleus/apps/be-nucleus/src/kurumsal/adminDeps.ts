import { type Sql, query } from '../db'
import { type Caller, callerById, isKeyUser, isSystemAccount } from '../guards/caller'
import type { Env } from '../serverOptions'
import type { Fetcher } from './oidc/types'
import { type KurumsalStore, readKurumsalStore } from './secretsRead'
import { type ProfileId, type ProfileSettings, isProfileId } from './settings'

/**
 * Shared by the settings screen's calls. Settings and test: Merkez Ekip and the system account (the
 * people nucleus's own /secrets routes accept). Logout: any signed-in user.
 */

export type AdminDeps = {
  read: Sql
  readStore: () => Promise<KurumsalStore>
  fetcher: Fetcher
  env: Env
  now: () => number
}

export const defaultAdminDeps = (): AdminDeps => ({
  read: query,
  readStore: () => readKurumsalStore(),
  fetcher: (input, init) => fetch(input, init),
  env: process.env,
  now: () => Math.floor(Date.now() / 1000),
})

export type AdminBody = { success: boolean; message?: string; data?: object }
export type AdminOutcome = { status: number; body: AdminBody; cookies: string[] }

export const done = (data: object, cookies: string[] = []): AdminOutcome => ({ status: 200, body: { success: true, data }, cookies })
export const refusal = (status: number, message: string): AdminOutcome => ({ status, body: { success: false, message }, cookies: [] })

type Gate = { caller: Caller } | { refusal: AdminOutcome }

export async function gate(userId: string | null, read: Sql, keyUserOnly: boolean): Promise<Gate> {
  const caller = userId ? await callerById(userId, read) : null
  if (!caller) return { refusal: refusal(401, 'Oturum bulunamadı.') }
  if (keyUserOnly && !(isKeyUser(caller) || isSystemAccount(caller))) {
    return { refusal: refusal(403, 'Kurumsal giriş ayarlarını yalnız Merkez Ekip yönetebilir.') }
  }
  return { caller }
}

/** The profile a screen call is about: the one it names, else the active one. */
export function profileFor(store: KurumsalStore, named: string | undefined): ProfileSettings {
  const id: ProfileId = named !== undefined && isProfileId(named) ? named : store.settings.activeProfile
  return store.settings.profiles[id]
}

export function reply(outcome: AdminOutcome): Response {
  const headers = new Headers({ 'content-type': 'application/json' })
  for (const cookie of outcome.cookies) headers.append('Set-Cookie', cookie)
  return new Response(JSON.stringify(outcome.body), { status: outcome.status, headers })
}
