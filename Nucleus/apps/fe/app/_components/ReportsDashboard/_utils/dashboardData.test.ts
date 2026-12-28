import { describe, expect, it } from 'bun:test'
import { coloredSeries, EMPTY_DASHBOARD, pivotCounts, readDashboard, withStatusLabel } from './dashboardData'

describe('dashboard data', () => {
  it('reads the answer with and without its envelope, and fills what is missing', () => {
    const rows = [{ team_name: 'A', audit_count: 2 }]
    expect(readDashboard({ data: { findingsPerTeam: rows } }).findingsPerTeam).toEqual(rows)
    expect(readDashboard({ findingsPerTeam: rows }).findingsPerTeam).toEqual(rows)
    expect(readDashboard({ data: { findingsPerTeam: rows } }).mapHeat).toEqual([])
    expect(readDashboard(null)).toEqual(EMPTY_DASHBOARD)
  })

  it('adds the counts of one location up per column', () => {
    const { data, columns } = pivotCounts(
      [
        { location_name: 'Depo', finding_type: 'Tertip', count: '2' },
        { location_name: 'Depo', finding_type: 'Tertip', count: 1 },
        { location_name: 'Depo', finding_type: 'Temizlik', count: 1 },
        { location_name: null, finding_type: '', count: 4 },
      ],
      'finding_type'
    )
    expect(columns).toEqual(['Tertip', 'Temizlik', 'Bilinmiyor'])
    expect(data).toEqual([
      { name: 'Depo', Tertip: 3, Temizlik: 1 },
      { name: 'Bilinmiyor', Bilinmiyor: 4 },
    ])
  })

  it('names the statuses as the legend does', () => {
    const labels = withStatusLabel([{ status: 'open' }, { status: 'in_progress' }, { status: 'closed' }])
    expect(labels.map((r) => r.status_label)).toEqual(['Açık', 'Devam Ediyor', 'Kapalı'])
  })

  it('starts the colours again after the tenth column', () => {
    const series = coloredSeries(Array.from({ length: 11 }, (_, i) => `t${i}`))
    expect(series[10]?.fill).toBe(series[0]?.fill ?? '')
  })
})
