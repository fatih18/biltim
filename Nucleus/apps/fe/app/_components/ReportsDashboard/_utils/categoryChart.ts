export type ChartSeries = { key: string; name?: string; fill: string }

const LABEL_LENGTH = 18

/** An axis label that fits under its bar; the tooltip shows the whole name. */
export function shortLabel(value: unknown): string {
  const text = String(value ?? '')
  return text.length > LABEL_LENGTH ? `${text.slice(0, LABEL_LENGTH - 1).trimEnd()}…` : text
}

/**
 * The narrowest width at which slanted names do not run into each other. A card
 * narrower than this scrolls sideways: a plant with thirty locations drew thirty
 * names on top of one another on a phone.
 */
export function categoryChartMinWidth(rowCount: number, barsPerRow: number): number {
  return 104 + rowCount * Math.max(34, barsPerRow * 14 + 10)
}
