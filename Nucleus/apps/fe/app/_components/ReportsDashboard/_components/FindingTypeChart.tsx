'use client'

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { type FindingTypeRow, findingTypeChartHeight, totalFindings } from '../_utils/findingTypeRows'

const tooltipStyle = {
  backgroundColor: '#0f172a',
  border: '1px solid #334155',
  borderRadius: 8,
  fontSize: 12,
}

/** Same footprint as the loaded chart, so the card does not jump when the data arrives. */
function FindingTypeSkeleton() {
  return (
    <div role="status" aria-label="Yükleniyor" className="flex h-[220px] flex-col justify-center gap-3 sm:h-[260px]">
      {[88, 64, 46, 30].map((w) => (
        <div key={w} className="flex items-center gap-2">
          <div className="h-3 w-16 animate-pulse rounded bg-slate-200 dark:bg-slate-800 xs:w-24" />
          <div
            className="h-5 animate-pulse rounded bg-slate-200 dark:bg-slate-800"
            style={{ width: `${w}%` }}
          />
        </div>
      ))}
    </div>
  )
}

export function FindingTypeChart(props: { rows: readonly FindingTypeRow[]; loading: boolean }) {
  if (props.loading && props.rows.length === 0) return <FindingTypeSkeleton />
  if (props.rows.length === 0) {
    return (
      <p className="py-10 text-center text-xs text-slate-600 dark:text-slate-400">
        Seçili filtrelerde bulgu yok.
      </p>
    )
  }
  return (
    <div>
      <ResponsiveContainer width="100%" height={findingTypeChartHeight(props.rows.length)}>
        <BarChart data={[...props.rows]} layout="vertical" margin={{ left: 8, right: 16 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
          <XAxis type="number" allowDecimals={false} stroke="#94a3b8" fontSize={12} />
          <YAxis type="category" dataKey="finding_type" width={110} stroke="#94a3b8" fontSize={11} interval={0} />
          <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(148,163,184,0.15)' }} />
          <Legend
            wrapperStyle={{ fontSize: 12 }}
            formatter={(value) => <span className="text-slate-700 dark:text-slate-300">{value}</span>}
          />
          <Bar dataKey="open_findings" name="Açık" stackId="t" fill="#f87171" />
          <Bar dataKey="in_progress_findings" name="Devam Ediyor" stackId="t" fill="#fbbf24" />
          <Bar dataKey="closed_findings" name="Kapalı" stackId="t" fill="#34d399" />
        </BarChart>
      </ResponsiveContainer>
      <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">Toplam {totalFindings(props.rows)} bulgu</p>
    </div>
  )
}
