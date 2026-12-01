import type { NotificationItem } from '../../_store/notificationStore/types'

export type NotificationRowProps = {
  item: NotificationItem
  onSelect: (item: NotificationItem) => undefined
}
