import { describe, expect, it } from 'bun:test'
import { alertsOf, logsOf } from './records'

const line = (message: string) => ({ timestamp: '2026-12-28T10:00:00Z', level: 'info', message })

describe('logsOf', () => {
  it('keeps a row key when newer lines arrive, so the scroll position holds', () => {
    const before = logsOf({ records: [line('a'), line('b')] }, 60)
    const after = logsOf({ records: [line('c'), line('a'), line('b')] }, 60)
    expect(after.slice(1).map((r) => r.key)).toEqual(before.map((r) => r.key))
  })

  it('tells identical lines apart and cuts at the limit', () => {
    const rows = logsOf({ records: [line('a'), line('a'), line('b')] }, 2)
    expect(rows).toHaveLength(2)
    expect(rows[0]?.key).not.toBe(rows[1]?.key)
  })
})

describe('alertsOf', () => {
  it('reads an alert and falls back to a plain title', () => {
    expect(alertsOf({ alerts: [{ id: '1', message: 'x' }] })).toEqual([{ key: '1', title: 'Uyarı', message: 'x' }])
    expect(alertsOf(null)).toEqual([])
  })
})
