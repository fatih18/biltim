import type React from 'react'

/** Mirrors NotificationRow while the list loads. */
export function NotificationRowSkeleton(): React.JSX.Element {
  return (
    <div className="px-4 py-3" aria-hidden="true">
      <div className="flex items-start gap-3">
        <div className="mt-2 h-2 w-2 animate-pulse rounded-full bg-slate-200 dark:bg-slate-700" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="h-4 w-2/3 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
            <div className="h-3 w-10 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
          </div>
          <div className="h-3 w-full animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
        </div>
      </div>
    </div>
  )
}
