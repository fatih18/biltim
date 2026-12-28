'use client'

import { useGenericApiActions } from '@/app/_hooks/UseNucleusApi'
import { useStore } from '@store/globalStore'
import { Bell } from 'lucide-react'
import type React from 'react'
import { useEffect, useEffectEvent, useRef } from 'react'
import { useClickOutside } from '../../_hooks/useClickOutside'
import { useNotificationStore } from '../../_store/notificationStore'
import { loadNotifications, loadUnreadCount } from '../../_utils/notificationRequests'
import { ICON_BUTTON } from '../../_utils/styles'
import { NotificationPanel } from '../NotificationPanel'

/** The bell, its unread badge and the panel it opens. */
export function NotificationBell(): React.JSX.Element {
  const store = useNotificationStore()
  const actions = useGenericApiActions()
  const userId = useStore().user?.id
  const wrapperRef = useRef<HTMLDivElement>(null)
  const unread = store.unreadCount

  useClickOutside(wrapperRef, () => {
    if (store.isOpen) store.isOpen = false
  })

  // Another account on the same device must not see the previous one's list or badge.
  const onUserChange = useEffectEvent(() => {
    store.reset()
    if (userId) loadUnreadCount(actions, store)
  })
  useEffect(() => {
    onUserChange()
  }, [userId])

  const onPanelToggle = useEffectEvent(() => {
    if (store.isOpen && userId) loadNotifications(actions, store)
  })
  useEffect(() => {
    onPanelToggle()
  }, [store.isOpen, userId])

  const count = unread > 9 ? '9+' : String(unread)
  const label = unread > 0 ? `Bildirimler (${count} okunmamış)` : 'Bildirimler'
  return (
    <div className="relative" ref={wrapperRef}>
      <button
        type="button"
        onClick={() => {
          store.isOpen = !store.isOpen
        }}
        className={ICON_BUTTON}
        aria-label={label}
        title={label}
        aria-expanded={store.isOpen}
      >
        <Bell size={20} aria-hidden="true" />
        {unread > 0 && (
          <span aria-hidden="true" className="absolute top-0 right-0 flex size-5 animate-bounce items-center justify-center rounded-full bg-red-600 text-xs text-white dark:bg-red-600 dark:text-white">
            {count}
          </span>
        )}
      </button>

      {store.isOpen && <NotificationPanel />}
    </div>
  )
}
