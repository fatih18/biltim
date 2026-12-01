'use client'

import { useHeaderStore } from '@store/headerStore'
import { ChevronDown } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type React from 'react'
import { isCategoryActive, isPathActive } from '../../_utils/pathMatch'
import { ACTIVE_ICON, ACTIVE_LABEL } from '../../_utils/styles'
import type { MobileCategoryMenuProps } from './types'

/** A category in the mobile menu that unfolds its items in place. */
export function MobileCategoryMenu({ category }: MobileCategoryMenuProps): React.JSX.Element {
  const path = usePathname()
  const headerStore = useHeaderStore()
  const isActive = isCategoryActive(path, category)
  const isUnfolded = headerStore.ui.mobileExpandedCategory === category.id

  return (
    <div className="space-y-1">
      <button
        type="button"
        aria-expanded={isUnfolded}
        onClick={() => headerStore.updateUi({ mobileExpandedCategory: isUnfolded ? null : category.id })}
        className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-4 py-3 transition-all duration-300 ${
          isActive
            ? 'border border-indigo-400/30 bg-gradient-to-r from-indigo-500/30 to-purple-500/30 dark:border-indigo-300/30'
            : 'hover:bg-slate-200 dark:hover:bg-white/10'
        }`}
      >
        <span className={isActive ? ACTIVE_ICON : ''}>{category.icon}</span>
        <span className={`flex-1 text-left font-medium ${isActive ? ACTIVE_LABEL : ''}`}>{category.label}</span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className={`transition-transform duration-300 ${isUnfolded ? 'rotate-180' : ''}`}
        />
      </button>

      {isUnfolded && category.items && (
        <div className="ml-4 space-y-1 border-l-2 border-indigo-500/30 pl-4 animate-in slide-in-from-top-2 duration-200 dark:border-indigo-300/30">
          {category.items.map((item) => {
            const isItemActive = isPathActive(path, item.href)
            return (
              <Link
                key={item.id}
                href={item.href || '#'}
                aria-current={isItemActive ? 'page' : undefined}
                onClick={() =>
                  headerStore.updateUi({ activeNav: item.id, isExpanded: false, mobileExpandedCategory: null })
                }
                className={`flex min-h-11 items-center gap-3 rounded-xl px-4 py-2.5 transition-all duration-200 ${
                  isItemActive
                    ? 'bg-gradient-to-r from-indigo-500/40 to-purple-500/40 text-slate-900 dark:text-white'
                    : 'text-slate-700 hover:bg-slate-200 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white'
                }`}
              >
                <span className={isItemActive ? ACTIVE_LABEL : 'text-slate-600 dark:text-slate-400'}>{item.icon}</span>
                <span className="text-sm font-medium">{item.label}</span>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
