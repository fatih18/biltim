import { describe, expect, test } from 'bun:test'
import type { HeaderNavCategory } from '../types'
import { activeNavIdFor, isCategoryActive, isPathActive } from './pathMatch'

const system: HeaderNavCategory = {
  id: 'system',
  label: 'Sistem',
  icon: null,
  items: [{ id: 'logs', label: 'Denetim Kayıtları', icon: null, href: '/logs' }],
}

const categories: HeaderNavCategory[] = [
  { id: 'dashboard', label: 'Ana Sayfa', icon: null, href: '/' },
  system,
  { id: 'bulgular', label: 'Bulgular', icon: null, href: '/bulgular' },
]

describe('header path matching', () => {
  test('the home link matches only the home page', () => {
    expect(isPathActive('/', '/')).toBe(true)
    expect(isPathActive('/bulgular', '/')).toBe(false)
  })

  test('a section link matches its sub-pages', () => {
    expect(isPathActive('/bulgular/12', '/bulgular')).toBe(true)
    expect(isPathActive('/bulgular', undefined)).toBe(false)
  })

  test('a dropdown category is active through its items', () => {
    expect(isCategoryActive('/logs', system)).toBe(true)
    expect(isCategoryActive('/bulgular', system)).toBe(false)
  })

  test('the active entry is the category link, else the dropdown item', () => {
    expect(activeNavIdFor('/', categories, [])).toBe('dashboard')
    expect(activeNavIdFor('/logs/x', categories, [])).toBe('logs')
    expect(activeNavIdFor('/bulgular', categories, [])).toBe('bulgular')
    expect(activeNavIdFor('/raporlar', categories, [])).toBeNull()
  })
})
