'use client'

import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CHART_AXIS, CHART_GRID, CHART_TARGET, chartTooltipStyle } from '../_utils/chartTheme'
import type { SummaryRow } from '../_utils/summaryTotals'

/** Rapor 7: average score per period against the target. */
export function ScoreTrendChart(props: { rows: SummaryRow[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={props.rows} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} />
        <XAxis dataKey="period" stroke={CHART_AXIS} fontSize={12} />
        <YAxis domain={[0, 100]} stroke={CHART_AXIS} fontSize={12} width={36} />
        <Tooltip contentStyle={chartTooltipStyle} />
        <Legend
          wrapperStyle={{ fontSize: 12 }}
          /* the swatch carries the colour; the label reads as text (§3.3) */
          formatter={(value) => <span className="text-slate-700 dark:text-slate-300">{value}</span>}
        />
        <ReferenceLine
          y={75}
          stroke={CHART_TARGET}
          strokeDasharray="6 3"
          label={{ value: 'Hedef 75', fill: CHART_TARGET, fontSize: 12, position: 'insideBottomRight' }}
        />
        <Line type="monotone" dataKey="avg_total" name="Ortalama Puan" stroke="#38bdf8" strokeWidth={2} dot />
        <Line type="monotone" dataKey="avg_target" name="Hedef" stroke={CHART_TARGET} strokeWidth={1} strokeDasharray="4 4" dot={false} />
      </LineChart>
    </ResponsiveContainer>
  )
}
