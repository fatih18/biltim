'use client'

import { useGSAP } from '@gsap/react'
import { useHeaderStore } from '@store/headerStore'
import type React from 'react'
import { useRef } from 'react'
import { animateMobileMenu } from '../../_utils/animations'
import { MobileCategoryLink } from '../MobileCategoryLink'
import { MobileCategoryMenu } from '../MobileCategoryMenu'
import { MobileNavItem } from '../MobileNavItem'
import type { MobileMenuProps } from './types'

/** The navigation below `lg`, unfolded by the menu button. */
export function MobileMenu({ categories, items }: MobileMenuProps): React.JSX.Element {
  const headerStore = useHeaderStore()
  const isExpanded = headerStore.ui.isExpanded
  const menuRef = useRef<HTMLDivElement>(null)

  useGSAP(() => animateMobileMenu(menuRef.current, isExpanded), {
    dependencies: [isExpanded],
    scope: menuRef,
  })

  return (
    <div
      ref={menuRef}
      className="mt-3 hidden border-t border-slate-300 pt-3 sm:mt-4 sm:pt-4 lg:hidden dark:border-white/20"
      style={{ display: isExpanded ? 'block' : 'none' }}
    >
      <nav className="flex flex-col gap-2" aria-label="Ana menü">
        {categories.length > 0
          ? categories.map((category) =>
              !category.items?.length && category.href ? (
                <MobileCategoryLink key={category.id} category={category} href={category.href} />
              ) : (
                <MobileCategoryMenu key={category.id} category={category} />
              )
            )
          : items.map((item) => <MobileNavItem key={item.id} item={item} />)}
      </nav>
    </div>
  )
}
