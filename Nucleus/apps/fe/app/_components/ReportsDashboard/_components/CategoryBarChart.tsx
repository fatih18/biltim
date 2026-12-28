'use client'

import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { type ChartSeries, categoryChartMinWidth, shortLabel } from '../_utils/categoryChart'
import { CHART_AXIS, CHART_GRID, CHART_TARGET, chartTooltipStyle } from '../_utils/chartTheme'
import type { SummaryRow } from '../_utils/summaryTotals'

type Props = {
  title: string
  rows: SummaryRow[]
  nameKey: string
  series: readonly ChartSeries[]
  /** One bar per row, the series on top of each other. */
  stacked?: boolean
  /** A 0–100 axis with the target line. */
  target?: number
  wholeNumbers?: boolean
  loading: boolean
}

/** Same height as the loaded chart, so the card does not jump when the rows arrive. */
function ChartSkeleton() {
  return (
    <div role="status" aria-label="Yükleniyor" className="flex h-[280px] items-end gap-3 px-2 pb-20 sm:gap-6">
      {[70, 45, 90, 30, 60].map((height) => (
        <div key={height} className="flex-1 animate-pulse rounded-t bg-slate-200 dark:bg-slate-800" style={{ height: `${height}%` }} />
      ))}
    </div>
  )
}

/** Bars per location or team. Wider than its card on a phone, so it scrolls sideways there; the legend stays put. */
export function CategoryBarChart(props: Props) {
  if (props.rows.length === 0) {
    return props.loading ? (
      <ChartSkeleton />
    ) : (
      <p className="py-10 text-center text-xs text-slate-600 dark:text-slate-400">Seçili filtrelerde veri yok.</p>
    )
  }
  const minWidth = categoryChartMinWidth(props.rows.length, props.stacked ? 1 : props.series.length)
  return (
    <div>
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region must be reachable by keyboard */}
      <div className="overflow-x-auto" role="region" aria-label={`${props.title} grafiği`} tabIndex={0}>
        <div style={{ minWidth }}>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={props.rows} margin={{ top: 8, right: 8, left: 48, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} vertical={false} />
              <XAxis
                dataKey={props.nameKey}
                stroke={CHART_AXIS}
                fontSize={12}
                interval={0}
                angle={-40}
                textAnchor="end"
                height={92}
                tickFormatter={shortLabel}
              />
              <YAxis
                allowDecimals={!props.wholeNumbers}
                domain={props.target === undefined ? undefined : [0, 100]}
                stroke={CHART_AXIS}
                fontSize={12}
                width={36}
              />
              <Tooltip contentStyle={chartTooltipStyle} cursor={{ fill: 'rgba(148,163,184,0.15)' }} />
              {props.target === undefined ? null : (
                <ReferenceLine y={props.target} stroke={CHART_TARGET} strokeDasharray="6 3" />
              )}
              {props.series.map((s) => (
                <Bar
                  key={s.key}
                  dataKey={s.key}
                  name={s.name ?? s.key}
                  stackId={props.stacked ? 'all' : undefined}
                  fill={s.fill}
                  maxBarSize={48}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
      {props.series.length > 1 ? (
        <ul className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-slate-700 dark:text-slate-300">
          {props.series.map((s) => (
            <li key={s.key} className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2.5 rounded-sm" style={{ backgroundColor: s.fill }} />
              {s.name ?? s.key}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
