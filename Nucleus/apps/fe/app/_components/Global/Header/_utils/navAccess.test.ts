import { describe, expect, test } from 'bun:test'
import type { HeaderNavCategory } from '../types'
import { type NavAccess, normalizeRoleName, visibleCategories, visibleItems } from './navAccess'

const system: HeaderNavCategory = {
  id: 'system',
  label: 'Sistem',
  icon: null,
  items: [
    { id: 'sistem-durumu', label: 'Sistem Durumu', icon: null, href: '/sistem-durumu' },
    { id: 'logs', label: 'Denetim Kayıtları', icon: null, href: '/logs' },
    { id: 'users', label: 'Kullanıcılar', icon: null, href: '/users' },
    { id: 'entegrasyonlar', label: 'Entegrasyonlar', icon: null, href: '/entegrasyonlar' },
    { id: 'ana-veri-yonetimi', label: 'Ana Veri Yönetimi', icon: null, href: '/ana-veri-yonetimi' },
    { id: 'iyilestirici-faaliyetler', label: 'İyileştirici', icon: null, href: '/iyilestirici-faaliyetler' },
  ],
}
const findings: HeaderNavCategory = { id: 'bulgular', label: 'Bulgular', icon: null, href: '/bulgular' }

const none: NavAccess = { canSeeUsers: false, canSeeMaster: false, canSeeIntegrations: false, canSeeSystemStatus: false, canSeeChangeLog: false, isAuditorOnly: false }

function itemIds(access: NavAccess): string[] {
  return (visibleCategories([system, findings], access)[0]?.items ?? []).map((item) => item.id)
}

describe('header menu filter', () => {
  test('godmin sees every system entry', () => {
    expect(itemIds({ ...none, canSeeUsers: true, canSeeMaster: true, canSeeIntegrations: true, canSeeSystemStatus: true, canSeeChangeLog: true })).toEqual([
      'sistem-durumu',
      'logs',
      'users',
      'entegrasyonlar',
      'ana-veri-yonetimi',
      'iyilestirici-faaliyetler',
    ])
  })

  test('Super Admin loses the sign-in settings and the change log', () => {
    expect(itemIds({ ...none, canSeeUsers: true, canSeeMaster: true, canSeeSystemStatus: true })).toEqual([
      'sistem-durumu',
      'users',
      'ana-veri-yonetimi',
      'iyilestirici-faaliyetler',
    ])
  })

  test('no rights hides the whole Sistem group', () => {
    expect(visibleCategories([system, findings], none).map((c) => c.id)).toEqual(['bulgular'])
  })

  test('Müdür keeps master data without the system tools', () => {
    expect(itemIds({ ...none, canSeeMaster: true })).toEqual(['ana-veri-yonetimi', 'iyilestirici-faaliyetler'])
  })

  test('an auditor-only account has no Bulgular menu', () => {
    const ids = visibleCategories([system, findings], { ...none, isAuditorOnly: true }).map((c) => c.id)
    expect(ids).toEqual([])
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
