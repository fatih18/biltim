import { describe, expect, it } from 'bun:test'
import { categoryChartMinWidth, shortLabel } from './categoryChart'

describe('category chart', () => {
  it('shortens only a name that does not fit', () => {
    expect(shortLabel('Su Tesisi')).toBe('Su Tesisi')
    expect(shortLabel('Çelikhane Ark Ocağı Kontrol Odası')).toBe('Çelikhane Ark Oca…')
    expect(shortLabel(null)).toBe('')
  })

  it('widens with the rows, and more where a row holds several bars', () => {
    expect(categoryChartMinWidth(3, 1)).toBeLessThan(254)
    expect(categoryChartMinWidth(30, 1)).toBeGreaterThan(1000)
    expect(categoryChartMinWidth(10, 3)).toBeGreaterThan(categoryChartMinWidth(10, 1))
  })
})
