import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto'
import { type Row, type Sql, query } from '../db'
import { secretsKeyFrom } from '../sso/secretsKey'
import type { Env } from '../serverOptions'
import {
  GLOBAL_KEYS,
  KURUMSAL_SCOPE,
  PROFILE_IDS,
  PROFILE_KEYS,
  type KurumsalSettings,
  type ProfileId,
  isProfileId,
  profileScope,
  settingsFrom,
} from './settings'

/**
 * Reads the values the Entegrasyonlar screen stored through nucleus's `PUT /secrets/:scope/:key`.
 * nucleus exposes no decrypt function to a host, so the envelope is opened here:
 * `v1:<iv b64>:<tag b64>:<ciphertext b64>`, aes-256-gcm, key = scrypt(masterKey, 'nucleus-secrets-v1', 32).
 */

const KEY_SALT = 'nucleus-secrets-v1'
const IV_BYTES = 12
const TAG_BYTES = 16

const derived = new Map<string, Buffer>()

function keyFor(masterKey: string): Buffer {
  const cached = derived.get(masterKey)
  if (cached) return cached
  const key = scryptSync(masterKey, KEY_SALT, 32)
  derived.set(masterKey, key)
  return key
}

export function decryptEnvelope(envelope: string, masterKey: string): string | null {
  try {
    const parts = envelope.split(':')
    if (parts.length !== 4 || parts[0] !== 'v1') return null
    const iv = Buffer.from(parts[1] ?? '', 'base64')
    const tag = Buffer.from(parts[2] ?? '', 'base64')
    const body = Buffer.from(parts[3] ?? '', 'base64')
    if (iv.length !== IV_BYTES || tag.length !== TAG_BYTES) return null
    const decipher = createDecipheriv('aes-256-gcm', keyFor(masterKey), iv)
    decipher.setAuthTag(tag)
    return Buffer.concat([decipher.update(body), decipher.final()]).toString('utf8')
  } catch {
    return null
  }
}

/** Same format as nucleus writes; used by tests and nowhere else. */
export function encryptEnvelope(plaintext: string, masterKey: string): string {
  const iv = randomBytes(IV_BYTES)
  const cipher = createCipheriv('aes-256-gcm', keyFor(masterKey), iv)
  const body = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  return ['v1', iv.toString('base64'), cipher.getAuthTag().toString('base64'), body.toString('base64')].join(':')
}

export type KurumsalField = {
  scope: string
  key: string
  set: boolean
  secret: boolean
  value: string
  preview: string
  version: number
  rotatedAt: string
}

export type KurumsalStore = {
  settings: KurumsalSettings
  globalFields: KurumsalField[]
  profileFields: Record<ProfileId, KurumsalField[]>
  storeAvailable: boolean
}

export type StoreDeps = { read: Sql; env: Env }

const defaultDeps = (): StoreDeps => ({ read: query, env: process.env })

const SELECT = `select scope, key, value_enc, preview, version, rotated_at from main.nucleus_secrets where scope = any($1) and is_active and value_enc <> ''`

const SCOPES = [KURUMSAL_SCOPE, ...PROFILE_IDS.map(profileScope)]
const SECRET_KEYS: readonly string[] = ['clientSecret']
/** Too large to hand to the screen; `set` says it is stored, the settings carry the text. */
const WITHHELD_KEYS: readonly string[] = ['samlIdpMetadata']

const isoOf = (value: Row[string]): string => (value instanceof Date ? value.toISOString() : typeof value === 'string' ? value : '')
const textOf = (value: Row[string]): string => (typeof value === 'string' ? value : '')

function emptyField(scope: string, key: string): KurumsalField {
  return { scope, key, set: false, secret: SECRET_KEYS.includes(key), value: '', preview: '', version: 0, rotatedAt: '' }
}

function scopeOfProfile(scope: string): ProfileId | null {
  const id = scope.startsWith(`${KURUMSAL_SCOPE}.`) ? scope.slice(KURUMSAL_SCOPE.length + 1) : ''
  return isProfileId(id) ? id : null
}

type Found = { plain: Map<string, string>; fields: Map<string, KurumsalField> }
const newFound = (): Found => ({ plain: new Map(), fields: new Map() })

async function readRows(deps: StoreDeps, masterKey: string): Promise<Map<string, Found>> {
  const byScope = new Map<string, Found>(SCOPES.map((scope) => [scope, newFound()]))
  const rows = await deps.read(SELECT, [SCOPES]).catch((error: Error) => {
    console.warn(`[kurumsal] kayıtlı kurumsal giriş bilgileri okunamadı: ${error.message}`)
    return []
  })
  for (const row of rows) {
    const scope = textOf(row.scope)
    const key = textOf(row.key)
    const found = byScope.get(scope)
    const allowed = scope === KURUMSAL_SCOPE ? GLOBAL_KEYS.some((k) => k === key) : PROFILE_KEYS.some((k) => k === key)
    if (!found || !allowed) continue
    const plain = decryptEnvelope(textOf(row.value_enc), masterKey)
    if (plain === null) {
      console.warn(`[kurumsal] ${key} değeri çözülemedi, atlandı`)
      continue
    }
    const secret = SECRET_KEYS.includes(key)
    found.plain.set(key, plain)
    found.fields.set(key, {
      scope,
      key,
      set: true,
      secret,
      value: secret || WITHHELD_KEYS.includes(key) ? '' : plain,
      preview: secret ? textOf(row.preview) : '',
      version: typeof row.version === 'number' ? row.version : Number(row.version) || 0,
      rotatedAt: isoOf(row.rotated_at),
    })
  }
  return byScope
}

const fieldsOf = (scope: string, keys: readonly string[], found: Found | undefined): KurumsalField[] =>
  keys.map((key) => found?.fields.get(key) ?? emptyField(scope, key))

export async function readKurumsalStore(deps: StoreDeps = defaultDeps()): Promise<KurumsalStore> {
  const masterKey = secretsKeyFrom(deps.env)
  const byScope = masterKey ? await readRows(deps, masterKey) : new Map<string, Found>()
  const profiles = new Map<ProfileId, Map<string, string>>()
  for (const [scope, found] of byScope) {
    const id = scopeOfProfile(scope)
    if (id) profiles.set(id, found.plain)
  }
  const global = byScope.get(KURUMSAL_SCOPE)
  const profileFields = {
    test: fieldsOf(profileScope('test'), PROFILE_KEYS, byScope.get(profileScope('test'))),
    preprod: fieldsOf(profileScope('preprod'), PROFILE_KEYS, byScope.get(profileScope('preprod'))),
    prod: fieldsOf(profileScope('prod'), PROFILE_KEYS, byScope.get(profileScope('prod'))),
  }
  return {
    settings: settingsFrom(global?.plain ?? new Map(), profiles),
    globalFields: fieldsOf(KURUMSAL_SCOPE, GLOBAL_KEYS, global),
    profileFields,
    storeAvailable: masterKey !== undefined,
  }
}

export async function readKurumsalSettings(deps?: StoreDeps): Promise<KurumsalSettings> {
  return (await readKurumsalStore(deps)).settings
}
