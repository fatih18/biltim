import { INK, RING, type Tone } from '../../_utils/format'

type Props = { icon: React.ReactNode; label: string; value: string; hint?: string; tone?: Tone }

export function Stat({ icon, label, value, hint, tone = 'neutral' }: Props) {
  return (
    <div className={`rounded-xl border bg-white p-4 dark:bg-slate-900 ${RING[tone]}`}>
      <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
        <span className={INK[tone]}>{icon}</span>
        {label}
      </div>
      <div className={`mt-2 text-2xl font-semibold ${INK[tone]}`}>{value}</div>
      {hint ? <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{hint}</div> : null}
    </div>
  )
}
