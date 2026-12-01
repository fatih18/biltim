'use client'

import { useHeaderStore } from '@store/headerStore'
import Link from 'next/link'
import type React from 'react'
import { pulseNavEntry } from '../../_utils/animations'
import { FLAT_ITEM_ACTIVE, FLAT_ITEM_IDLE } from '../../_utils/styles'
import type { NavItemProps } from './types'

/** A flat menu entry, used only when the header is given no categories. */
export function DesktopNavItem({ item }: NavItemProps): React.JSX.Element {
  const headerStore = useHeaderStore()
  const isActive = headerStore.ui.activeNav === item.id
  const className = `nav-item-${item.id} group relative flex min-h-11 items-center gap-2 rounded-lg px-2 py-1 transition-all duration-300 ${
    isActive ? FLAT_ITEM_ACTIVE : FLAT_ITEM_IDLE
  }`

  function choose(): undefined {
    headerStore.updateUi({ activeNav: item.id, isExpanded: false })
    pulseNavEntry(item.id)
    item.onClick?.()
    return undefined
  }

  const content = (
    <>
      <span className="transition-transform duration-300 group-hover:rotate-12">{item.icon}</span>
      <span className="text-sm font-medium">{item.label}</span>
      {item.badge ? (
        <span className="absolute -top-1 -right-1 flex size-4 animate-pulse items-center justify-center rounded-full bg-red-500 text-xs text-white dark:bg-red-600 dark:text-white">
          {item.badge}
        </span>
      ) : null}
    </>
  )

  if (item.href) {
    return (
      <Link href={item.href} onClick={choose} className={className}>
        {content}
      </Link>
    )
  }
  return (
    <button type="button" onClick={choose} className={className}>
      {content}
    </button>
  )
}
