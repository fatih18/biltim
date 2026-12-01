'use client'

import { relativeTime } from '@/app/(pages)/(shared)/logs/labels'
import type React from 'react'
import type { NotificationRowProps } from './types'

/** One notification. Time is worded in Turkish by the audit-log screen's helper. */
export function NotificationRow({ item, onSelect }: NotificationRowProps): React.JSX.Element {
  return (
    <button
      type="button"
      className={`w-full px-4 py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60 ${
        item.is_seen ? '' : 'bg-indigo-50/50 dark:bg-indigo-500/10'
      }`}
      onClick={() => onSelect(item)}
    >
      <div className="flex items-start gap-3">
        <div className="mt-2">
          <div
            className={`h-2 w-2 rounded-full ${
              item.is_seen ? 'bg-slate-300 dark:bg-slate-600' : 'bg-indigo-500 dark:bg-indigo-400'
            }`}
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span
              className={`truncate text-sm text-slate-900 dark:text-slate-100 ${
                item.is_seen ? 'font-medium' : 'font-semibold'
              }`}
            >
              {item.title}
            </span>
            <span className="flex-shrink-0 text-[11px] text-slate-600 dark:text-slate-400">
              {relativeTime(item.created_at, new Date())}
            </span>
          </div>
          {item.body && (
            <p className="mt-0.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">{item.body}</p>
          )}
          {item.entity_name && (
            <span className="mt-1 inline-block rounded bg-indigo-50 px-1.5 py-0.5 text-[11px] text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
              {item.entity_name}
            </span>
          )}
        </div>
      </div>
    </button>
  )
}
