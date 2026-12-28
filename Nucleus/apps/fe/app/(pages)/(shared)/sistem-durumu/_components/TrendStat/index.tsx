import { series, spanMinutes, statsOf } from '../../_utils/chart'
import { INK, RING, type Tone } from '../../_utils/format'
import type { Json } from '../../_utils/json'
import { Spark } from '../Spark'

export type Trend = { samples: Json[]; failed: boolean }

type Props = {
  icon: React.ReactNode
  label: string
  value: string
  hint?: string
  tone?: Tone
  trend: Trend
  path: string
  max?: number
}

/**
 * A number with the shape of the hour behind it. The reading answers "what is
 * true now"; the line answers "is it getting worse", which is the question
 * someone opens this screen to ask.
 */
export function TrendStat({ icon, label, value, hint, tone = 'neutral', trend, path, max }: Props) {
  const values = series(trend.samples, path)
  const stats = statsOf(values)
  const span = spanMinutes(trend.samples)
  return (
    <div className={`overflow-hidden rounded-xl border bg-white dark:bg-slate-900 ${RING[tone]}`}>
      <div className="p-4 pb-2">
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
          <span className={INK[tone]}>{icon}</span>
          {label}
        </div>
        <div className="mt-2 flex flex-wrap items-baseline gap-2">
          <span className={`text-2xl font-semibold ${INK[tone]}`}>{value}</span>
          {stats && span ? (
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              son {span} dk · en yüksek {stats.max.toFixed(stats.max < 10 ? 1 : 0)}
            </span>
          ) : null}
        </div>
        {hint ? <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{hint}</div> : null}
      </div>
      <Spark
        values={values}
        tone={tone === 'neutral' ? 'info' : tone}
        max={max}
        label={`${label} seyri`}
        emptyText={trend.failed ? 'geçmiş okunamadı' : undefined}
      />
    </div>
  )
}
