import { describe, expect, it } from 'bun:test'
import { counts, list, num, text } from './json'

const snap = { system: { cpu: { usage: 31.2 } } }

describe('num', () => {
  it('reads a nested metric', () => {
    expect(num(snap, 'system.cpu.usage')).toBe(31.2)
  })

  it('answers null for a path that is not there, rather than NaN', () => {
    for (const path of ['system.gpu.usage', 'nope', 'system.cpu', 'system.cpu.usage.deeper']) {
      expect(num(snap, path)).toBeNull()
    }
  })

  it('refuses a non-finite reading', () => {
    expect(num({ a: { b: Number.NaN } }, 'a.b')).toBeNull()
    expect(num({ a: { b: 'yüksek' } }, 'a.b')).toBeNull()
  })
})

describe('other readers', () => {
  it('answer empty for a missing or foreign value', () => {
    expect(text(null, 'a')).toBe('')
    expect(list({ a: 1 }, 'a')).toEqual([])
    expect(counts({ by: { '200': 3, x: 'y' } }, 'by')).toEqual({ '200': 3 })
    expect(counts(undefined, 'by')).toEqual({})
  })
})
