import type { NotificationListResponse } from 'nucleus-core-ts/client'

export type NotificationItem = NotificationListResponse['data'][number]

export type NotificationStoreProps = {
  isOpen: boolean
  items: NotificationItem[]
  isLoading: boolean
  /** The server's own unread count, not the length of the 20 rows loaded. */
  unreadCount: number
  /** The row opened in the panel (full text and button), or null. */
  openId: string | null
}

export type NotificationStoreMethods = {
  reset: () => undefined
}

export type NotificationStore = NotificationStoreProps & NotificationStoreMethods
