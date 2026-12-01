'use client'

import { useHeaderStore } from '@store/headerStore'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type React from 'react'
import { isPathActive } from '../../_utils/pathMatch'
import { ACTIVE_ICON, ACTIVE_LABEL } from '../../_utils/styles'
import type { MobileCategoryLinkProps } from './types'

/** A plain-link category in the mobile menu. */
export function MobileCategoryLink({ category, href }: MobileCategoryLinkProps): React.JSX.Element {
  const path = usePathname()
  const headerStore = useHeaderStore()
  const isActive = isPathActive(path, href)

  return (
    <Link
      href={href}
      aria-current={isActive ? 'page' : undefined}
      onClick={() => headerStore.updateUi({ activeNav: category.id, isExpanded: false })}
      className={`flex min-h-11 items-center gap-3 rounded-xl px-4 py-3 transition-all duration-300 ${
        isActive
          ? 'border border-indigo-400/30 bg-gradient-to-r from-indigo-500/30 to-purple-500/30 dark:border-indigo-300/30'
          : 'hover:bg-slate-200 dark:hover:bg-white/10'
      }`}
    >
      <span className={isActive ? ACTIVE_ICON : ''}>{category.icon}</span>
      <span className={`font-medium ${isActive ? ACTIVE_LABEL : ''}`}>{category.label}</span>
    </Link>
  )
}
