export type FindingTypeRow = {
  finding_type: string
  count: number
  open_findings: number
  in_progress_findings: number
  closed_findings: number
}

/** Tallest the chart gets before the card scrolls inside: one row per finding type. */
export const FINDING_TYPE_ROW_PX = 34
export const FINDING_TYPE_MIN_HEIGHT = 180

export const findingTypeChartHeight = (rows: number) =>
  Math.max(FINDING_TYPE_MIN_HEIGHT, rows * FINDING_TYPE_ROW_PX + 56)

/** The same data as the card shows, for the sentence under an empty chart and for tests. */
export const totalFindings = (rows: readonly FindingTypeRow[]) => rows.reduce((sum, r) => sum + r.count, 0)
