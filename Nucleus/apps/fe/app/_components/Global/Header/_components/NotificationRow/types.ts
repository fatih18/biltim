import type { TargetAccess } from '@/app/_utils/notificationTarget'
import type { NotificationItem } from '../../_store/notificationStore/types'

export type NotificationRowProps = {
  item: NotificationItem
  isOpen: boolean
  access: TargetAccess
  onToggle: (item: NotificationItem) => undefined
  onGo: (href: string) => undefined
}
