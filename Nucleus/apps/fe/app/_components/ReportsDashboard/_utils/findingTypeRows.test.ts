import { describe, expect, it } from 'bun:test'
import { FINDING_TYPE_MIN_HEIGHT, findingTypeChartHeight, totalFindings } from './findingTypeRows'

const row = (type: string, count: number) => ({
  finding_type: type,
  count,
  open_findings: count,
  in_progress_findings: 0,
  closed_findings: 0,
})

describe('findingTypeRows', () => {
  it('sums the findings of every type', () => {
    expect(totalFindings([row('Güvenlik', 4), row('Düzen', 3)])).toBe(7)
    expect(totalFindings([])).toBe(0)
  })

  it('grows with the number of types and never gets shorter than the minimum', () => {
    expect(findingTypeChartHeight(0)).toBe(FINDING_TYPE_MIN_HEIGHT)
    expect(findingTypeChartHeight(12)).toBeGreaterThan(findingTypeChartHeight(3))
  })
})
