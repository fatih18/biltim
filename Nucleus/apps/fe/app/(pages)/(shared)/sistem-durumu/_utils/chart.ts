/**
 * Turning an hour of snapshots into something you can read at a glance.
 *
 * /monitoring/history answers 360 snapshots for the last 60 minutes — one every
 * ten seconds — each carrying the whole metric tree. A number on its own says
 * what is true now; the shape of the last hour says whether it is getting
 * worse, which is the question someone opens this screen to answer.
 *
 * Everything here is pure so it can be checked without a browser.
 */

import { type Json, num } from './json'

/** The series for one metric, oldest first, with gaps dropped. */
export function series(snapshots: Json[], path: string): number[] {
  return snapshots.map((s) => num(s, path)).filter((v): v is number => v !== null)
}

export type Stats = { min: number; max: number; avg: number; last: number } | null

export function statsOf(values: number[]): Stats {
  if (values.length === 0) return null
  let min = Number.POSITIVE_INFINITY
  let max = Number.NEGATIVE_INFINITY
  let sum = 0
  for (const v of values) {
    if (v < min) min = v
    if (v > max) max = v
    sum += v
  }
  return { min, max, avg: sum / values.length, last: values[values.length - 1] ?? 0 }
}

/**
 * An SVG polyline for a sparkline.
 *
 * The baseline is zero, not the series minimum: a CPU line that never drops
 * below 30% should not be drawn as if it touches the floor, or a flat-but-high
 * metric reads as calm. A series with one point draws a flat line rather than
 * dividing by zero.
 */
export function sparkPoints(values: number[], width: number, height: number, max?: number): string {
  if (values.length === 0) return ''
  const ceiling = Math.max(max ?? 0, ...values, 1)
  const step = values.length > 1 ? width / (values.length - 1) : 0
  return values
    .map((v, i) => {
      const x = values.length > 1 ? i * step : width / 2
      const y = height - (v / ceiling) * height
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
}

/** How long the history actually covers, which is not always what was asked for. */
export function spanMinutes(snapshots: Json[]): number | null {
  if (snapshots.length < 2) return null
  const first = num(snapshots[0], 'timestamp')
  const last = num(snapshots[snapshots.length - 1], 'timestamp')
  if (first === null || last === null) return null
  return Math.max(0, Math.round((last - first) / 60000))
}
