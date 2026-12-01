import type { JSX } from 'react'
import { cn } from '@/app/_utils'

export type SkeletonHeaderProps = {
  className?: string
}

const NAV_PLACEHOLDERS = ['home', 'system', 'audit', 'findings', 'reports']
const BLOCK = 'animate-pulse bg-slate-200 dark:bg-slate-700'

/** Mirrors HeaderBar while the session is checked: same padding, breakpoints and controls. */
export function SkeletonHeader({ className }: SkeletonHeaderProps): JSX.Element {
  return (
    <header
      aria-busy="true"
      className={cn(
        'relative z-30 border-b border-slate-200 bg-white shadow-sm dark:border-slate-600/50 dark:bg-gradient-to-r dark:from-slate-800 dark:via-slate-700 dark:to-slate-800 dark:shadow-xl',
        className
      )}
    >
      <div className="px-3 py-3 xs:px-4 sm:px-6 sm:py-4">
        <div className="flex items-center justify-between gap-2">
          <div className={cn('size-11 rounded-lg lg:hidden', BLOCK)} />

          <div className="hidden items-center gap-1 lg:flex xl:gap-2">
            {NAV_PLACEHOLDERS.map((key) => (
              <div key={key} className="flex min-h-11 items-center gap-2 px-3 py-2">
                <div className={cn('size-4 rounded', BLOCK)} />
                <div className={cn('h-4 w-16 rounded-md', BLOCK)} />
              </div>
            ))}
          </div>

          <div className="flex items-center gap-1 xs:gap-2 sm:gap-3">
            <div className={cn('size-11 rounded-lg', BLOCK)} />
            <div className={cn('size-11 rounded-lg', BLOCK)} />
            <div className="flex min-h-11 items-center gap-2 px-1.5 xs:px-2 sm:gap-3 sm:px-3">
              <div className={cn('size-8 rounded-full', BLOCK)} />
              <div className={cn('hidden h-4 w-24 rounded-md sm:block', BLOCK)} />
            </div>
          </div>
        </div>
      </div>
    </header>
  )
}
