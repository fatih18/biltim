import { describe, expect, spyOn, test } from 'bun:test'
import type { QueryParam } from '../guards/caller'
import { decryptEnvelope, encryptEnvelope, readKurumsalStore } from './secretsRead'
import { GLOBAL_KEYS, PROFILE_KEYS, profileScope } from './settings'

const env = { SESSION_TOKEN_SECRET: 'session-secret-for-tests' }
const masterOf = async (): Promise<string> => {
  const { secretsKeyFrom } = await import('../sso/secretsKey')
  return secretsKeyFrom(env) ?? ''
}

describe('envelope', () => {
  test('round trip and format', () => {
    const e = encryptEnvelope('merhaba ğüşiöç', 'k1')
    const parts = e.split(':')
    expect(parts.length).toBe(4)
    expect(parts[0]).toBe('v1')
    expect(Buffer.from(parts[1] ?? '', 'base64').length).toBe(12)
    expect(decryptEnvelope(e, 'k1')).toBe('merhaba ğüşiöç')
  })
  test('wrong key, tampering and malformed input give null', () => {
    const e = encryptEnvelope('secret', 'k1')
    expect(decryptEnvelope(e, 'k2')).toBeNull()
    const parts = e.split(':')
    const body = Buffer.from(parts[3] ?? '', 'base64')
    body[0] = (body[0] ?? 0) ^ 1
    expect(decryptEnvelope([...parts.slice(0, 3), body.toString('base64')].join(':'), 'k1')).toBeNull()
    expect(decryptEnvelope('garbage', 'k1')).toBeNull()
    expect(decryptEnvelope('v2:a:b:c', 'k1')).toBeNull()
    expect(decryptEnvelope('', 'k1')).toBeNull()
  })
})

describe('readKurumsalStore', () => {
  const rowOf = (scope: string, key: string, value: string, master: string, preview = '') => ({
    scope, key, value_enc: encryptEnvelope(value, master), preview, version: 2, rotated_at: new Date('2026-01-02T03:04:05Z'),
  })

  test('four scopes land in the right profile; secret and metadata never in fields', async () => {
    const master = await masterOf()
    const rows = [
      rowOf('biltim.kurumsalSso', 'enabled', 'true', master),
      rowOf('biltim.kurumsalSso', 'activeProfile', 'prod', master),
      rowOf(profileScope('test'), 'issuer', 'https://test.example/', master),
      rowOf(profileScope('prod'), 'issuer', 'https://prod.example/', master),
      rowOf(profileScope('prod'), 'clientSecret', 'TOP-SECRET-VALUE', master, '••••ALUE'),
      rowOf(profileScope('prod'), 'samlIdpMetadata', '<EntityDescriptor>BIG</EntityDescriptor>', master),
      rowOf('other.scope', 'issuer', 'https://evil.example/', master),
      rowOf(profileScope('test'), 'enabled', 'true', master),
    ]
    let params: QueryParam[] = []
    const store = await readKurumsalStore({ read: async (_text, p = []) => { params = p; return rows }, env })
    expect(params).toEqual([['biltim.kurumsalSso', 'biltim.kurumsalSso.test', 'biltim.kurumsalSso.preprod', 'biltim.kurumsalSso.prod']])
    expect(store.storeAvailable).toBe(true)
    expect(store.settings.enabled).toBe(true)
    expect(store.settings.activeProfile).toBe('prod')
    expect(store.settings.profiles.test.issuer).toBe('https://test.example/')
    expect(store.settings.profiles.prod.issuer).toBe('https://prod.example/')
    expect(store.settings.profiles.prod.clientSecret).toBe('TOP-SECRET-VALUE')
    expect(store.settings.profiles.prod.samlIdpMetadata).toContain('BIG')
    expect(store.settings.profiles.preprod.issuer).toBe('')
    const json = JSON.stringify([store.globalFields, store.profileFields])
    expect(json).not.toContain('TOP-SECRET-VALUE')
    expect(json).not.toContain('BIG')
    const prod = store.profileFields.prod
    expect(prod.map((f) => f.key)).toEqual([...PROFILE_KEYS])
    expect(prod.find((f) => f.key === 'clientSecret')).toMatchObject({ set: true, secret: true, value: '', preview: '••••ALUE', scope: profileScope('prod') })
    expect(prod.find((f) => f.key === 'samlIdpMetadata')).toMatchObject({ set: true, value: '' })
    expect(prod.find((f) => f.key === 'issuer')).toMatchObject({ set: true, value: 'https://prod.example/', version: 2, rotatedAt: '2026-01-02T03:04:05.000Z' })
    expect(store.globalFields.map((f) => f.key)).toEqual([...GLOBAL_KEYS])
    expect(store.profileFields.test.find((f) => f.key === 'enabled')).toBeUndefined()
  })
  test('undecryptable value is skipped', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => undefined)
    const rows = [{ scope: profileScope('test'), key: 'clientId', value_enc: 'v1:bad:bad:bad', preview: '', version: 1, rotated_at: null }]
    const store = await readKurumsalStore({ read: async () => rows, env })
    warn.mockRestore()
    expect(store.profileFields.test.find((f) => f.key === 'clientId')?.set).toBe(false)
    expect(store.settings.profiles.test.clientId).toBe('')
  })
  test('query error gives defaults and storeAvailable true', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => undefined)
    const store = await readKurumsalStore({ read: async () => { throw new Error('relation missing') }, env })
    warn.mockRestore()
    expect(store.storeAvailable).toBe(true)
    expect(store.settings.enabled).toBe(false)
    expect(store.globalFields.every((f) => !f.set)).toBe(true)
  })
  test('no master key means storeAvailable false and no query', async () => {
    let called = false
    const store = await readKurumsalStore({ read: async () => { called = true; return [] }, env: {} })
    expect(store.storeAvailable).toBe(false)
    expect(called).toBe(false)
    expect(store.profileFields.test.length).toBe(PROFILE_KEYS.length)
  })
})
