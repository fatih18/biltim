'use client'

import { useHeaderStore } from '@store/headerStore'
import Link from 'next/link'
import type React from 'react'
import { pulseNavEntry } from '../../_utils/animations'
import { FLAT_ITEM_ACTIVE, FLAT_ITEM_IDLE } from '../../_utils/styles'
import type { MobileNavItemProps } from './types'

/** A flat entry in the mobile menu, used only when the header is given no categories. */
export function MobileNavItem({ item }: MobileNavItemProps): React.JSX.Element {
  const headerStore = useHeaderStore()
  const isActive = headerStore.ui.activeNav === item.id
  const className = `relative flex min-h-11 items-center gap-3 rounded-lg px-4 py-3 transition-all duration-300 ${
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
      {item.icon}
      <span className="font-medium">{item.label}</span>
      {item.badge ? (
        <span className="ml-auto rounded-full bg-red-500 px-2 py-1 text-xs text-white dark:bg-red-600 dark:text-white">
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
