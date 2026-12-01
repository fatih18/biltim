'use client'

import { createStore } from 'h-state'
import type { MethodCreators } from 'h-state/dist/types'
import type { NotificationStoreMethods, NotificationStoreProps } from './types'

const initialStore: NotificationStoreProps = {
  isOpen: false,
  items: [],
  isLoading: false,
  unreadCount: 0,
  openId: null,
}

function createReset(store: NotificationStoreProps) {
  function reset(): undefined {
    store.isOpen = false
    store.items = []
    store.isLoading = false
    store.unreadCount = 0
    store.openId = null
    return undefined
  }
  return reset
}

const storeMethodCreators: MethodCreators<NotificationStoreProps, NotificationStoreMethods> = {
  reset: createReset,
}

const { useStore } = createStore<NotificationStoreProps, NotificationStoreMethods>(
  initialStore,
  storeMethodCreators
)

export { useStore as useNotificationStore }
