import { beforeEach, describe, expect, test } from 'bun:test'
import { type OnceStore, claimOnce } from './replay'

let store: OnceStore
beforeEach(() => {
  store = new Map()
})

describe('claimOnce', () => {
  test('first claim wins, the same key is refused until it expires', () => {
    expect(claimOnce(store, 'a', 200, 100)).toBe(true)
    expect(claimOnce(store, 'a', 200, 150)).toBe(false)
    expect(claimOnce(store, 'b', 200, 150)).toBe(true)
    expect(claimOnce(store, 'a', 400, 200)).toBe(true)
  })
  test('expired entries are pruned', () => {
    claimOnce(store, 'a', 200, 100)
    claimOnce(store, 'b', 300, 250)
    expect(store.has('a')).toBe(false)
  })
})
