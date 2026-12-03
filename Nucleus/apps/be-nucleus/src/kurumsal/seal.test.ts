import { describe, expect, test } from 'bun:test'
import { BROKER_LABEL, FLOW_LABEL, derivedSecret, open, sameText, seal } from './seal'

describe('seal', () => {
  test('round trip', async () => {
    const token = await seal('hello', 's1', 60, 1000)
    expect(token.split('.').length).toBe(2)
    expect(await open(token, 's1', 1010)).toBe('hello')
  })
  test('expiry', async () => {
    const token = await seal('hello', 's1', 60, 1000)
    expect(await open(token, 's1', 1060)).toBeNull()
    expect(await open(token, 's1', 5000)).toBeNull()
  })
  test('tamper, other secret, malformed', async () => {
    const token = await seal('hello', 's1', 60, 1000)
    const [iv, body] = token.split('.')
    const flipped = `${iv}.${(body ?? '').slice(0, -2)}${(body ?? '').endsWith('AA') ? 'BB' : 'AA'}`
    expect(await open(flipped, 's1', 1010)).toBeNull()
    expect(await open(token, 's2', 1010)).toBeNull()
    expect(await open('nope', 's1', 1010)).toBeNull()
    expect(await open('', 's1', 1010)).toBeNull()
  })
  test('sameText', () => {
    expect(sameText('abc', 'abc')).toBe(true)
    expect(sameText('abc', 'abd')).toBe(false)
    expect(sameText('abc', 'abcd')).toBe(false)
  })
  test('derivedSecret', () => {
    expect(derivedSecret({}, FLOW_LABEL)).toBeUndefined()
    const a = derivedSecret({ SESSION_TOKEN_SECRET: 'x' }, FLOW_LABEL)
    expect(a).toMatch(/^[0-9a-f]{64}$/)
    expect(a).not.toBe(derivedSecret({ SESSION_TOKEN_SECRET: 'x' }, BROKER_LABEL))
  })
})
