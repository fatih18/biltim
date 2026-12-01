import { describe, expect, test } from 'bun:test'
import { looksOffline } from './index'

describe('looksOffline', () => {
  test('reads the message of a thrown network error', () => {
    expect(looksOffline(new TypeError('Failed to fetch'))).toBe(true)
    expect(looksOffline(new TypeError('Load failed'))).toBe(true)
  })

  test("reads the action layer's { message } and a bare string", () => {
    expect(looksOffline({ message: 'NetworkError when attempting to fetch resource.' })).toBe(true)
    expect(looksOffline('Network request failed')).toBe(true)
  })

  test('a refusal from the server is not offline', () => {
    expect(looksOffline({ message: 'Unauthorized' })).toBe(false)
    expect(looksOffline({ message: null })).toBe(false)
    expect(looksOffline(new Error('Request failed'))).toBe(false)
    expect(looksOffline()).toBe(false)
  })
})
