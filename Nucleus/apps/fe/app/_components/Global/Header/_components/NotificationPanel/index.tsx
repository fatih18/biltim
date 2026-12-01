'use client'

import { useGenericApiActions } from '@/app/_hooks/UseNucleusApi'
import { useGetUserRole } from '@/app/_hooks/user/useGetUserRole'
import { targetAccessFor, withOpenNonce } from '@/app/_utils/notificationTarget'
import { Bell } from 'lucide-react'
import { useRouter } from 'next/navigation'
import type React from 'react'
import { useNotificationStore } from '../../_store/notificationStore'
import type { NotificationItem } from '../../_store/notificationStore/types'
import { normalizeRoleName } from '../../_utils/navAccess'
import { markAllSeen, markSeen } from '../../_utils/notificationRequests'
import { NotificationRow } from '../NotificationRow'
import { NotificationRowSkeleton } from '../NotificationRow/NotificationRowSkeleton'

const SKELETON_ROWS = ['a', 'b', 'c']

/**
 * The open notification list. Below `sm` it spans the screen width under the
 * header; the bell is not at the right edge there, and a panel hung from it
 * ran off the left side of a 320 px phone.
 */
export function NotificationPanel(): React.JSX.Element {
  const store = useNotificationStore()
  const actions = useGenericApiActions()
  const router = useRouter()
  const unread = store.unreadCount

  const { roleName, roles, isGod } = useGetUserRole()
  const roleNames = [roleName ?? '', ...(roles ?? []).map((role) => role?.name ?? '')]
    .filter(Boolean)
    .map(normalizeRoleName)
  const access = targetAccessFor(roleNames, isGod)

  function toggle(item: NotificationItem): undefined {
    if (!item.is_seen) markSeen(actions, store, item.id)
    store.openId = store.openId === item.id ? null : item.id
    return undefined
  }

  function go(href: string): undefined {
    store.isOpen = false
    // A fresh address per click, so opening the same notification again still moves the home page (homeFocus ignores `n`).
    router.push(withOpenNonce(href, Date.now()))
    return undefined
  }

  return (
    <div className="fixed inset-x-2 top-[4.5rem] z-50 overflow-hidden rounded-xl bg-white shadow-2xl ring-1 ring-slate-200 sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-96 dark:bg-slate-900 dark:shadow-black/40 dark:ring-white/10">
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-1 dark:border-transparent dark:bg-gradient-to-r dark:from-slate-700 dark:to-slate-800">
        <span className="py-2 font-semibold text-slate-900 dark:text-white">Bildirimler</span>
        {unread > 0 && (
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-red-500 px-2 py-0.5 text-xs text-white dark:bg-red-600 dark:text-white">
              {unread} yeni
            </span>
            <button
              type="button"
              onClick={() => markAllSeen(actions, store)}
              className="min-h-11 rounded-lg px-2 text-xs text-slate-700 hover:bg-slate-200 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
            >
              Tümünü okundu işaretle
            </button>
          </div>
        )}
      </div>

      <div className="max-h-[70vh] overflow-y-auto sm:max-h-96" aria-busy={store.isLoading}>
        {store.isLoading ? (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {SKELETON_ROWS.map((key) => (
              <NotificationRowSkeleton key={key} />
            ))}
          </div>
        ) : store.items.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <Bell className="mx-auto mb-2 h-8 w-8 text-slate-700 dark:text-slate-300" aria-hidden="true" />
            <p className="text-sm text-slate-500 dark:text-slate-400">Bildiriminiz yok</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {store.items.map((item) => (
              <NotificationRow
                key={item.id}
                item={item}
                isOpen={store.openId === item.id}
                access={access}
                onToggle={toggle}
                onGo={go}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
