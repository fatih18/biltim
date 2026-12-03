import { type RouteGroup, defineRoute } from 'nucleus-core-ts/server'
import { type Row, query } from '../db'
import { readKurumsalSettings } from '../kurumsal/secretsRead'
import { isKurumsalReady } from '../kurumsal/settings'
import { type Env, SSO_SCOPE, isSsoReady } from './settings'

/** Reads the stored keys of the Microsoft scope. Injected so the tests need no database. */
export type StoredKeysReader = () => Promise<ReadonlySet<string>>

function keysOf(rows: Row[]): ReadonlySet<string> {
  const keys = new Set<string>()
  for (const row of rows) {
    const value = row.key
    if (typeof value === 'string') keys.add(value)
  }
  return keys
}

/**
 * The keys stored for the Microsoft scope. Before the first boot with the secrets feature the
 * table does not exist yet; that reads as "nothing stored", the truth at that moment, and the
 * error is logged rather than thrown so the login page keeps working.
 */
export const readStoredKeys: StoredKeysReader = async () => {
  const rows = await query(
    `select key from main.nucleus_secrets where scope = $1 and is_active and value_enc <> ''`,
    [SSO_SCOPE],
  ).catch((error: Error) => {
    console.warn(`[sso] kayıtlı Microsoft giriş bilgileri okunamadı: ${error.message}`)
    return []
  })
  return keysOf(rows)
}

export async function readSsoReady(read: StoredKeysReader = readStoredKeys, env: Env = process.env): Promise<boolean> {
  return isSsoReady(await read(), env)
}

/** Reads whether the corporate sign-in is ready. Injected so the tests need no database. */
export type KurumsalReadyReader = () => Promise<boolean>

/** A read error is "not ready": the login page must keep working, and the button just stays hidden. */
export const readKurumsalReady: KurumsalReadyReader = async () => {
  try {
    return isKurumsalReady(await readKurumsalSettings())
  } catch (error) {
    console.warn(`[kurumsal] hazır olup olmadığı okunamadı: ${error instanceof Error ? error.name : 'Error'}`)
    return false
  }
}

/** Both answers of `GET /biltim/sso`, each reader injectable. */
export async function ssoStatus(
  readMicrosoft: () => Promise<boolean> = readSsoReady,
  readKurumsal: KurumsalReadyReader = readKurumsalReady,
): Promise<{ microsoft: boolean; kurumsal: boolean }> {
  const [microsoft, kurumsal] = await Promise.all([readMicrosoft(), readKurumsal()])
  return { microsoft, kurumsal }
}

/**
 * `GET /biltim/sso`: whether the login page offers "Microsoft ile giriş yap".
 *
 * Public (config.json `authorization.publicPaths`), because the login page asks before anyone is
 * signed in. It answers two booleans (Microsoft, corporate OIDC) and nothing else: no value, no preview, not even which key is
 * missing; that detail is for the godmin's settings screen (`GET /secrets/slots`).
 */
export const ssoStatusRoute = defineRoute({
  method: 'GET',
  path: '/sso',
  isPublic: true,
  detail: { tags: ['Biltim'], summary: 'Whether Microsoft and corporate sign-in are configured' },
  handler: async () => ({ success: true, data: await ssoStatus() }),
})

/** Mounted beside `BiltimRoutes` under the same prefix, so the path is `/biltim/sso`. */
export const SsoRoutes: RouteGroup = { prefix: '/biltim', routes: [ssoStatusRoute] }
