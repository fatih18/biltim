import type { ChartSeries } from './categoryChart'
import type { FindingTypeRow } from './findingTypeRows'
import type { MapRow, OverdueRow, PlanRow } from './reportRows'
import type { SummaryRow } from './summaryTotals'

/** What /reports/dashboard answers: one list per card. */
export type DashboardData = {
  byLocationType: SummaryRow[]
  byFindingType: FindingTypeRow[]
  statusCounts: SummaryRow[]
  overdueActions: OverdueRow[]
  scoresByDepartment: SummaryRow[]
  byStepCode: SummaryRow[]
  scoreTrend: SummaryRow[]
  planCompliance: PlanRow[]
  findingsPerTeam: SummaryRow[]
  departmentSummary: SummaryRow[]
  mapHeat: MapRow[]
}

export const EMPTY_DASHBOARD: DashboardData = {
  byLocationType: [],
  byFindingType: [],
  statusCounts: [],
  overdueActions: [],
  scoresByDepartment: [],
  byStepCode: [],
  scoreTrend: [],
  planCompliance: [],
  findingsPerTeam: [],
  departmentSummary: [],
  mapHeat: [],
}

/** With or without its envelope; a list the server left out reads as empty. */
export type DashboardResponse = (Partial<DashboardData> & { data?: Partial<DashboardData> | null }) | null | undefined

export const readDashboard = (response: DashboardResponse): DashboardData => ({
  ...EMPTY_DASHBOARD,
  ...(response?.data ?? response),
})

const CHART_COLORS = [
  '#38bdf8', '#34d399', '#fbbf24', '#f87171', '#a78bfa',
  '#fb923c', '#22d3ee', '#e879f9', '#a3e635', '#f472b6',
]

export const coloredSeries = (columns: readonly string[]): ChartSeries[] =>
  columns.map((key, i) => ({ key, fill: CHART_COLORS[i % CHART_COLORS.length] ?? '#38bdf8' }))

const STATUS_LABELS: Record<string, string> = { open: 'Açık', in_progress: 'Devam Ediyor' }

/** The status rows with the word the chart's legend uses; every other status counts as closed. */
export const withStatusLabel = (rows: readonly SummaryRow[]): SummaryRow[] =>
  rows.map((r) => ({ ...r, status_label: STATUS_LABELS[String(r.status ?? '')] ?? 'Kapalı' }))

const UNKNOWN = 'Bilinmiyor'

/** One chart row per location, one column per `columnKey` value, counts added up. */
export function pivotCounts(rows: readonly SummaryRow[], columnKey: string): { data: SummaryRow[]; columns: string[] } {
  const columns = new Set<string>()
  const byLocation = new Map<string, SummaryRow>()
  for (const row of rows) {
    const name = String(row.location_name ?? '') || UNKNOWN
    const column = String(row[columnKey] ?? '') || UNKNOWN
    columns.add(column)
    const entry = byLocation.get(name) ?? { name }
    entry[column] = (Number(entry[column]) || 0) + (Number(row.count) || 0)
    byLocation.set(name, entry)
  }
  return { data: [...byLocation.values()], columns: [...columns] }
}
