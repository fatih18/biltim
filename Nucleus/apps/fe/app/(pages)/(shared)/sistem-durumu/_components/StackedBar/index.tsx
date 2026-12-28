import type { DurumGrubu } from '../../_utils/traffic'

const RENK = { good: 'bg-emerald-500', warn: 'bg-amber-500', bad: 'bg-rose-500' } as const

/**
 * One bar carrying the whole population, split by share.
 *
 * A stacked bar answers the question a row of counters cannot: how much of the
 * traffic is each thing. It also makes a small number of server errors
 * visible next to a large number of successes, which a percentage rounded to
 * one decimal hides.
 */
export function StackedBar({ parcalar, bosMesaj }: { parcalar: DurumGrubu[]; bosMesaj: string }) {
  if (parcalar.length === 0) {
    return <p className="text-xs text-slate-600 dark:text-slate-400">{bosMesaj}</p>
  }
  return (
    <div className="space-y-3">
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        {parcalar.map((p) => (
          <div
            key={p.etiket}
            className={RENK[p.ton]}
            /* En küçük dilim bile görünsün: yüzde 0.4'lük bir hata payı
               tamamen kaybolursa çubuk "hiç hata yok" demiş olur. */
            style={{ width: `${Math.max(p.oran, p.adet > 0 ? 1.5 : 0)}%` }}
            title={`${p.etiket}: ${p.adet} (%${p.oran.toFixed(1)})`}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {parcalar.map((p) => (
          <span key={p.etiket} className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300">
            <span className={`h-2 w-2 rounded-full ${RENK[p.ton]}`} />
            {p.etiket}
            <span className="font-semibold text-slate-900 dark:text-slate-100">{p.adet}</span>
            <span className="text-slate-500 dark:text-slate-400">%{p.oran.toFixed(1)}</span>
          </span>
        ))}
      </div>
    </div>
  )
}
