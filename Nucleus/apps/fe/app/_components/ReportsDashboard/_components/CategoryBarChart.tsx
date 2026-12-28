'use client'

import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { type ChartSeries, categoryChartMinWidth, shortLabel } from '../_utils/categoryChart'
import { CHART_AXIS, CHART_GRID, CHART_TARGET, chartTooltipStyle } from '../_utils/chartTheme'

type Props = {
  title: string
  rows: Record<string, unknown>[]
  nameKey: string
  series: readonly ChartSeries[]
  /** One bar per row, the series on top of each other. */
  stacked?: boolean
  /** A 0–100 axis with the target line. */
  target?: number
  wholeNumbers?: boolean
}

/** Bars per location or team. Wider than its card on a phone, so it scrolls sideways there; the legend stays put. */
export function CategoryBarChart(props: Props) {
  const minWidth = categoryChartMinWidth(props.rows.length, props.stacked ? 1 : props.series.length)
  return (
    <div>
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region must be reachable by keyboard */}
      <div className="overflow-x-auto" role="region" aria-label={`${props.title} grafiği`} tabIndex={0}>
        <div style={{ minWidth }}>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={props.rows} margin={{ top: 8, right: 8, left: 32, bottom: 0 }}>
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
