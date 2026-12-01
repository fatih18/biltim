'use client'

import { useHeaderStore } from '@store/headerStore'
import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type React from 'react'
import { isPathActive } from '../../_utils/pathMatch'
import type { DesktopDropdownItemProps } from './types'

/** One link inside a desktop category dropdown. */
export function DesktopDropdownItem({ item, isFirst }: DesktopDropdownItemProps): React.JSX.Element {
  const path = usePathname()
  const headerStore = useHeaderStore()
  const isActive = isPathActive(path, item.href)

  return (
    <Link
      href={item.href || '#'}
      aria-current={isActive ? 'page' : undefined}
      onClick={() => headerStore.updateUi({ activeNav: item.id, openCategory: null })}
      className={`group mx-2 flex min-h-11 items-center gap-3 rounded-xl px-4 py-2.5 transition-all duration-200 ${
        isActive
          ? 'bg-gradient-to-r from-indigo-500 to-purple-500 text-slate-900 shadow-lg shadow-indigo-500/30 dark:from-indigo-500 dark:to-purple-500 dark:text-white dark:shadow-indigo-500/30'
          : 'text-slate-700 hover:bg-gradient-to-r hover:from-indigo-50 hover:to-purple-50 dark:text-slate-200 dark:hover:from-indigo-500/20 dark:hover:to-purple-500/20'
      } ${isFirst ? '' : 'mt-1'}`}
    >
      <span
        className={`transition-all duration-200 ${
          isActive
            ? 'text-slate-900 dark:text-white'
            : 'text-slate-500 group-hover:scale-110 group-hover:text-indigo-500 dark:text-slate-400 dark:group-hover:text-indigo-300'
        }`}
      >
        {item.icon}
      </span>
      <span
        className={`text-sm font-medium ${isActive ? '' : 'group-hover:text-indigo-600 dark:group-hover:text-indigo-300'}`}
      >
        {item.label}
      </span>
      <ChevronRight
        size={14}
        aria-hidden="true"
        className={`ml-auto -translate-x-2 opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100 ${
          isActive ? 'text-white/70' : 'text-indigo-400 dark:text-indigo-300'
        }`}
      />
    </Link>
  )
}
