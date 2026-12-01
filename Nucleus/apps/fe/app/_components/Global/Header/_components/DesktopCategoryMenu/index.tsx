'use client'

import { useHeaderStore } from '@store/headerStore'
import { ChevronDown } from 'lucide-react'
import { usePathname } from 'next/navigation'
import type React from 'react'
import { useRef } from 'react'
import { useClickOutside } from '../../_hooks/useClickOutside'
import { isCategoryActive } from '../../_utils/pathMatch'
import { ACTIVE_ICON, ACTIVE_LABEL, ACTIVE_PILL } from '../../_utils/styles'
import { DesktopDropdownItem } from '../DesktopDropdownItem'
import type { DesktopCategoryMenuProps } from './types'

/** A top-level menu entry that opens a dropdown of its items. */
export function DesktopCategoryMenu({ category }: DesktopCategoryMenuProps): React.JSX.Element {
  const path = usePathname()
  const headerStore = useHeaderStore()
  const wrapperRef = useRef<HTMLDivElement>(null)
  const isActive = isCategoryActive(path, category)
  const isOpen = headerStore.ui.openCategory === category.id

  useClickOutside(wrapperRef, () => {
    if (headerStore.ui.openCategory === category.id) headerStore.updateUi({ openCategory: null })
  })

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => headerStore.updateUi({ openCategory: isOpen ? null : category.id })}
        className={`group relative flex min-h-11 items-center gap-2 rounded-xl px-3 py-2 transition-all duration-300 ${
          isActive ? ACTIVE_PILL : 'hover:bg-slate-200 hover:shadow-md dark:hover:bg-white/10'
        } ${isOpen ? 'bg-slate-200 dark:bg-white/10' : ''}`}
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
        <ChevronDown
          size={14}
          aria-hidden="true"
          className={`transition-transform duration-300 ${isOpen ? 'rotate-180' : ''} ${isActive ? ACTIVE_ICON : ''}`}
        />
        {isActive && (
          <span className="absolute -bottom-1 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full bg-gradient-to-r from-indigo-400 to-purple-400 dark:from-indigo-300 dark:to-purple-300" />
        )}
      </button>

      {isOpen && category.items && (
        <div className="absolute top-full left-0 z-[9999] mt-2 min-w-[220px] overflow-hidden rounded-2xl border border-slate-300 bg-white/95 py-2 shadow-2xl shadow-black/20 backdrop-blur-xl animate-in fade-in slide-in-from-top-2 duration-200 dark:border-white/20 dark:bg-slate-900/95 dark:shadow-black/40">
          <div className="absolute inset-0 -z-10 bg-gradient-to-br from-slate-50 to-slate-100/80 dark:from-slate-900 dark:to-slate-900/80" />
          {category.items.map((item, index) => (
            <DesktopDropdownItem key={item.id} item={item} isFirst={index === 0} />
          ))}
        </div>
      )}
    </div>
  )
}
