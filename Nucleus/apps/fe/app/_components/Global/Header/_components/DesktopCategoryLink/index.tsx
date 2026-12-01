'use client'

import { useHeaderStore } from '@store/headerStore'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type React from 'react'
import { isPathActive } from '../../_utils/pathMatch'
import { ACTIVE_ICON, ACTIVE_LABEL, ACTIVE_PILL } from '../../_utils/styles'
import type { DesktopCategoryLinkProps } from './types'

/** A top-level menu entry that is a plain link (no dropdown). */
export function DesktopCategoryLink({ category, href }: DesktopCategoryLinkProps): React.JSX.Element {
  const path = usePathname()
  const headerStore = useHeaderStore()
  const isActive = isPathActive(path, href)

  return (
    <Link
      href={href}
      aria-current={isActive ? 'page' : undefined}
      className={`group relative flex min-h-11 items-center gap-2 rounded-xl px-3 py-2 transition-all duration-300 ${
        isActive ? ACTIVE_PILL : 'hover:bg-slate-200 hover:shadow-md dark:hover:bg-white/10'
      }`}
      onClick={() => headerStore.updateUi({ activeNav: category.id, openCategory: null })}
    >
      <span
        className={`transition-all duration-300 ${
          isActive
            ? ACTIVE_ICON
            : 'group-hover:scale-110 group-hover:text-indigo-600 dark:group-hover:text-indigo-300'
        }`}
      >
        {category.icon}
      </span>
      <span className={`text-sm font-medium ${isActive ? ACTIVE_LABEL : ''}`}>{category.label}</span>
      {isActive && (
        <span className="absolute -bottom-1 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full bg-gradient-to-r from-indigo-400 to-purple-400 dark:from-indigo-300 dark:to-purple-300" />
      )}
    </Link>
  )
}
