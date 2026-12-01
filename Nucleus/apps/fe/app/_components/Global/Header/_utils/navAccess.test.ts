import { describe, expect, test } from 'bun:test'
import type { HeaderNavCategory } from '../types'
import { type NavAccess, normalizeRoleName, visibleCategories, visibleItems } from './navAccess'

const system: HeaderNavCategory = {
  id: 'system',
  label: 'Sistem',
  icon: null,
  items: [
    { id: 'sistem-durumu', label: 'Sistem Durumu', icon: null, href: '/sistem-durumu' },
    { id: 'users', label: 'Kullanıcılar', icon: null, href: '/users' },
    { id: 'entegrasyonlar', label: 'Entegrasyonlar', icon: null, href: '/entegrasyonlar' },
    { id: 'ana-veri-yonetimi', label: 'Ana Veri Yönetimi', icon: null, href: '/ana-veri-yonetimi' },
    { id: 'iyilestirici-faaliyetler', label: 'İyileştirici', icon: null, href: '/iyilestirici-faaliyetler' },
  ],
}
const findings: HeaderNavCategory = { id: 'bulgular', label: 'Bulgular', icon: null, href: '/bulgular' }

const none: NavAccess = { canSeeUsers: false, canSeeMaster: false, canSeeIntegrations: false, isAuditorOnly: false }

function itemIds(access: NavAccess): string[] {
  return (visibleCategories([system, findings], access)[0]?.items ?? []).map((item) => item.id)
}

describe('header menu filter', () => {
  test('godmin sees every system entry', () => {
    expect(itemIds({ ...none, canSeeUsers: true, canSeeMaster: true, canSeeIntegrations: true })).toEqual([
      'sistem-durumu',
      'users',
      'entegrasyonlar',
      'ana-veri-yonetimi',
      'iyilestirici-faaliyetler',
    ])
  })

  test('Merkez Ekip loses only the sign-in settings', () => {
    expect(itemIds({ ...none, canSeeUsers: true, canSeeMaster: true })).toEqual([
      'sistem-durumu',
      'users',
      'ana-veri-yonetimi',
      'iyilestirici-faaliyetler',
    ])
  })

  test('no rights leaves only the status page', () => {
    expect(itemIds(none)).toEqual(['sistem-durumu'])
  })

  test('an auditor-only account has no Bulgular menu', () => {
    const ids = visibleCategories([system, findings], { ...none, isAuditorOnly: true }).map((c) => c.id)
    expect(ids).toEqual(['system'])
  })

  test('master sections match by sub-path, not by prefix text', () => {
    const items = [
      { id: 'a', label: 'a', icon: null, href: '/ana-veri-yonetimi/sorular' },
      { id: 'b', label: 'b', icon: null, href: '/ana-veri-yonetimi-raporu' },
      { id: 'c', label: 'c', icon: null, href: '/kullanicilar/1' },
    ]
    expect(visibleItems(items, none).map((item) => item.id)).toEqual(['b'])
  })

  test('role names are compared trimmed, lowercase, single-spaced', () => {
    expect(normalizeRoleName('  Content   Manager Core Team ')).toBe('content manager core team')
  })
})
