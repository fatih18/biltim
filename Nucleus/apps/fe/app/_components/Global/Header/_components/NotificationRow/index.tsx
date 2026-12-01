'use client'

import { relativeTime } from '@/app/(pages)/(shared)/logs/labels'
import { notificationTarget } from '@/app/_utils/notificationTarget'
import { ChevronDown } from 'lucide-react'
import type React from 'react'
import type { NotificationRowProps } from './types'

/**
 * One notification. Closed it is a two-line preview; open it shows the whole
 * title and body (the customer could not read the clipped text) and, when the
 * notification points somewhere, a button to go there.
 */
export function NotificationRow({ item, isOpen, access, onToggle, onGo }: NotificationRowProps): React.JSX.Element {
  const target = isOpen ? notificationTarget(item, access) : null
  const clip = isOpen ? '' : 'truncate'
  return (
    <div className={item.is_seen ? '' : 'bg-indigo-50/50 dark:bg-indigo-500/10'}>
      <button
        type="button"
        aria-expanded={isOpen}
        className="min-h-11 w-full px-4 py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60"
        onClick={() => onToggle(item)}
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
            <div className="flex items-start justify-between gap-2">
              <span
                className={`min-w-0 break-words text-sm text-slate-900 dark:text-slate-100 ${clip} ${
                  item.is_seen ? 'font-medium' : 'font-semibold'
                }`}
              >
                {item.title}
              </span>
              <span className="flex flex-shrink-0 items-center gap-1 text-[11px] text-slate-600 dark:text-slate-400">
                {relativeTime(item.created_at, new Date())}
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </span>
            </div>
            {item.body && (
              <p
                className={`mt-0.5 break-words text-xs text-slate-600 dark:text-slate-400 ${
                  isOpen ? 'whitespace-pre-wrap' : 'line-clamp-2'
                }`}
              >
                {item.body}
              </p>
            )}
          </div>
        </div>
      </button>
      {target && (
        <div className="px-4 pb-3 pl-9">
          <button
            type="button"
            onClick={() => onGo(target.href)}
            className="min-h-11 w-full rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white transition-colors hover:bg-indigo-700 xs:w-auto dark:bg-indigo-500 dark:hover:bg-indigo-400"
          >
            {target.label}
          </button>
        </div>
      )}
    </div>
  )
}
