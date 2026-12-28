import { GRID } from '../../_utils/format'

/** The first read only: later reads keep the figures on screen. */
export function StatusSkeleton() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Ölçümler okunuyor">
      {['health', 'resources', 'traffic'].map((section) => (
        <div key={section} className="space-y-3">
          <div className="h-4 w-40 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
          <div className={GRID}>
            {['a', 'b', 'c', 'd'].map((tile) => (
              <div key={tile} className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
