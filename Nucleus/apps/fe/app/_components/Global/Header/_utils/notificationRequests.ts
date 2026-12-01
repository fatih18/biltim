import { readListResponse } from '@/app/_hooks/UseServerList'
import type { NotificationUnseenCountResponse } from 'nucleus-core-ts/client'
import type { NotificationItem, NotificationStore } from '../_store/notificationStore/types'
import type { HeaderApiActions } from './apiTypes'

type UnseenCount = NotificationUnseenCountResponse['data']

function seenNow(item: NotificationItem): NotificationItem {
  return item.is_seen ? item : { ...item, is_seen: true, seen_at: new Date().toISOString() }
}

/*
 * The badge reads the server's own unread count. It used to count the list —
 * which returns read and unread alike — so after every reload the badge showed
 * all notifications ever received (#33).
 */
export function loadUnreadCount(actions: HeaderApiActions, store: NotificationStore): undefined {
  actions.NOTIFICATION_UNSEEN_COUNT?.start({
    payload: {},
    onAfterHandle: (data: UnseenCount | null) => {
      const count = Number(data?.count ?? 0)
      store.unreadCount = Number.isFinite(count) ? count : 0
    },
    onErrorHandle: (error) => console.error('Unread count failed', error),
  })
  return undefined
}

/*
 * Opening the panel is reading it (#33). The items stay listed, just no longer
 * counted as new. One request for all, decided by the server's count as well
 * as the rows loaded: older unseen rows count too. The badge is re-read after.
 */
export function markAllSeen(actions: HeaderApiActions, store: NotificationStore): undefined {
  if (store.unreadCount <= 0 && !store.items.some((item) => !item.is_seen)) return undefined
  actions.NOTIFICATION_MARK_ALL_SEEN?.start({
    payload: {},
    onAfterHandle: () => {
      store.items = store.items.map(seenNow)
      loadUnreadCount(actions, store)
    },
    onErrorHandle: (error) => console.error('Mark all seen failed', error),
  })
  return undefined
}

export function markSeen(actions: HeaderApiActions, store: NotificationStore, id: string): undefined {
  actions.NOTIFICATION_MARK_SEEN?.start({
    payload: { notification_id: id },
    onAfterHandle: () => {
      store.items = store.items.map((item) => (item.id === id ? seenNow(item) : item))
      store.unreadCount = Math.max(0, store.unreadCount - 1)
    },
    onErrorHandle: (error) => console.error('Mark seen failed', error),
  })
  return undefined
}

/*
 * The module's list takes only limit/offset/type and is already the caller's
 * own rows. It answers a bare array, not the {items, meta} envelope, which
 * readListResponse reads either way.
 */
export function loadNotifications(actions: HeaderApiActions, store: NotificationStore): undefined {
  store.isLoading = true
  actions.GET_NOTIFICATIONS?.start({
    payload: { limit: 20 },
    onAfterHandle: (data) => {
      store.items = readListResponse<NotificationItem>(data).items
      store.isLoading = false
      markAllSeen(actions, store)
    },
    onErrorHandle: () => {
      console.error('Failed to load notifications')
      store.isLoading = false
    },
  })
  return undefined
}
