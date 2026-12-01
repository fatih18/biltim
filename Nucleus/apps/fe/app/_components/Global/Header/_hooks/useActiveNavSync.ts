import { useHeaderStore } from '@store/headerStore'
import { usePathname } from 'next/navigation'
import { useEffect, useEffectEvent } from 'react'
import type { HeaderNavCategory, HeaderNavItem } from '../types'
import { activeNavIdFor } from '../_utils/pathMatch'

/** Keeps the highlighted menu entry on the section the address is in. */
export function useActiveNavSync(categories: HeaderNavCategory[], items: HeaderNavItem[]): void {
  const path = usePathname()
  const headerStore = useHeaderStore()
  const activeNav = headerStore.ui.activeNav
  const pathNavId = activeNavIdFor(path, categories, items)

  const syncActiveNav = useEffectEvent(() => {
    if (pathNavId && headerStore.ui.activeNav !== pathNavId) {
      headerStore.updateUi({ activeNav: pathNavId })
    }
  })

  useEffect(() => {
    syncActiveNav()
  }, [pathNavId, activeNav])
}
