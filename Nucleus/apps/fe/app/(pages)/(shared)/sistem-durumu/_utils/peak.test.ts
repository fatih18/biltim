import { describe, expect, it } from 'bun:test'
import { storedPeak } from './peak'

describe('storedPeak', () => {
  it('reads the stored peak, whose moment arrives as strings', () => {
    const snapshot = {
      peaks: { 'requests.perMinute': { value: 929, at: 1796116870350, context: { cpu: '41.5', p95: '12', errorRate: '0' } } },
    }
    expect(storedPeak(snapshot)).toEqual({ requestsPerMinute: 929, at: 1796116870350, cpu: 41.5, responseTime: 12, errorRate: 0 })
  })

  it('leaves a number that was not stored empty rather than zero', () => {
    expect(storedPeak({ peaks: { 'requests.perMinute': { value: 5 } } })).toMatchObject({ cpu: null, errorRate: null, at: null })
  })

  it('answers null when nothing is stored', () => {
    expect(storedPeak(null)).toBeNull()
    expect(storedPeak({ peaks: {} })).toBeNull()
  })
})
