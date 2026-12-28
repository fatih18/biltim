import { describe, expect, it } from 'bun:test'
import { parseDate } from './reportDates'

describe('parseDate', () => {
  it('keeps a real day', () => {
    expect(parseDate(' 2019-02-10 ')).toBe('2019-02-10')
    expect(parseDate('2020-02-29')).toBe('2020-02-29')
  })

  it('drops a well-formed day that does not exist', () => {
    for (const day of ['2019-02-29', '2019-02-30', '2019-13-01', '2019-00-10', '2019-04-31', '0000-01-01'])
      expect(parseDate(day)).toBeNull()
  })

  it('drops anything else', () => {
    for (const value of ['abc', '', '2019-2-1', undefined, null]) expect(parseDate(value)).toBeNull()
  })
})
