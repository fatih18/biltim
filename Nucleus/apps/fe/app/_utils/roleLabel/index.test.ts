import { describe, expect, test } from 'bun:test'
import { roleDescription, roleKindLabel, roleLabel } from './index'

describe('roleLabel', () => {
  test('sabit tablo: her sistem rolü Türkçe', () => {
    expect(roleLabel({ name: 'godmin' })).toBe('godmin')
    expect(roleLabel({ name: 'Super Admin' })).toBe('Super Admin')
    expect(roleLabel({ name: 'Content Manager Core Team' })).toBe('Merkez Ekip')
    expect(roleLabel({ name: 'Manager' })).toBe('Müdür')
    expect(roleLabel({ name: 'Field Manager' })).toBe('Saha Sorumlusu')
    expect(roleLabel({ name: 'Auditor' })).toBe('Denetçi')
  })
  test('alias doluysa alias kazanır; boşluk ve büyük/küçük harf önemsiz', () => {
    expect(roleLabel({ name: 'Auditor', alias: 'Denetçi' })).toBe('Denetçi')
    expect(roleLabel({ name: 'Auditor', alias: '  ' })).toBe('Denetçi')
    expect(roleLabel({ name: ' auditor ' })).toBe('Denetçi')
  })
  test('bilinmeyen rol veritabanı adıyla görünür', () => {
    expect(roleLabel({ name: 'Basic' })).toBe('Basic')
    expect(roleLabel({})).toBe('')
  })
})

describe('roleDescription', () => {
  test('altı rolün açıklaması tek haritadan gelir', () => {
    expect(roleDescription({ name: 'Auditor' })).toBe(
      'Kendi ekibinin denetimlerini yapar, bulgu ekler; bulgu değiştiremez.'
    )
    expect(roleDescription({ name: 'Manager' })).toBe('Denetim planlar ve her şeyi görür; onaylayamaz.')
    expect(roleDescription({ name: 'godmin' })).toBe('Sistem hesabı: her şey.')
    expect(roleDescription({ name: 'Super Admin' })).toBe('Yönetici.')
  })
  test('bilinmeyen rolde yedek metin', () => {
    expect(roleDescription({ name: 'Basic' }, 'x')).toBe('x')
    expect(roleDescription({ name: 'Basic' })).toBeNull()
  })
})

test('roleKindLabel', () => {
  expect(roleKindLabel(true)).toBe('Sistem Rolü')
  expect(roleKindLabel(false)).toBe('Ek Rol')
})
