import type { summaryTotals } from '../_utils/summaryTotals'

function StatCard(props: { label: string; value: string; tone?: 'default' | 'good' | 'warn' | 'bad' }) {
  const toneClass =
    props.tone === 'good'
      ? 'text-emerald-700 dark:text-emerald-300'
      : props.tone === 'warn'
        ? 'text-amber-700 dark:text-amber-300'
        : props.tone === 'bad'
          ? 'text-rose-700 dark:text-rose-300'
          : 'text-sky-700 dark:text-sky-300'
  return (
    <div className="rounded-xl border border-slate-300 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-4 py-3">
      <div className="text-[11px] text-slate-600 dark:text-slate-400">{props.label}</div>
      <div className={`mt-1 text-xl font-bold ${toneClass}`}>{props.value}</div>
    </div>
  )
}

/*
 * One card per finding status (open, in progress and closed add up to the
 * total), late findings and how long a finding stays open. The last one comes
 * from the heat map, which the date window does not narrow: its label says so.
 */
export function SummaryCards({ totals }: { totals: ReturnType<typeof summaryTotals> }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
      <StatCard label="Toplam Denetim" value={String(totals.auditCount)} />
      <StatCard label="Son Dönem Ort. Puan" value={totals.lastAvg} tone={Number(totals.lastAvg) >= 75 ? 'good' : 'warn'} />
      <StatCard label="Açık Bulgu" value={String(totals.open)} tone="warn" />
      <StatCard label="Devam Eden" value={String(totals.inProgress)} tone="warn" />
      <StatCard label="Kapalı Bulgu" value={String(totals.closed)} tone="good" />
      <StatCard label="Termin Geçmiş" value={String(totals.overdue)} tone={totals.overdue > 0 ? 'bad' : 'good'} />
      <StatCard
        label="Ort. Kapanma (tüm zamanlar)"
        value={totals.avgCloseDays == null ? '—' : `${totals.avgCloseDays.toFixed(1)} gün`}
        tone={totals.avgCloseDays == null ? undefined : totals.avgCloseDays <= 14 ? 'good' : 'warn'}
      />
    </div>
  )
}
