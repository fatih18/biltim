import { type MapRow, type OverdueRow, overdueTotal } from './reportRows'

type Cell = string | number | boolean | null | undefined
export type SummaryRow = Record<string, Cell>

const num = (v: Cell) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

/** The numbers of the strip above the cards, from the same rows the cards show. */
export function summaryTotals(data: {
  departmentSummary: readonly SummaryRow[]
  scoreTrend: readonly SummaryRow[]
  overdueActions: readonly OverdueRow[]
  mapHeat: readonly MapRow[]
}) {
  const sum = (key: string) => data.departmentSummary.reduce((s, r) => s + num(r[key]), 0)
  const last = data.scoreTrend[data.scoreTrend.length - 1]
  // Locations that have closed nothing are left out, not counted as zero days.
  const days = data.mapHeat.filter((l) => l.avg_close_days != null).map((l) => num(l.avg_close_days))
  return {
    auditCount: sum('audit_count'),
    open: sum('open_findings'),
    inProgress: sum('in_progress_findings'),
    closed: sum('closed_findings'),
    overdue: overdueTotal(data.overdueActions),
    lastAvg: last ? num(last.avg_total).toFixed(1) : '-',
    avgCloseDays: days.length === 0 ? null : days.reduce((s, d) => s + d, 0) / days.length,
  }
}
