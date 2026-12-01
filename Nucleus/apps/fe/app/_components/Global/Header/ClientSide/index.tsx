'use client'

import { useStore } from '@store/globalStore'
import { usePathname } from 'next/navigation'
import type React from 'react'
import { HeaderBar } from '../_components/HeaderBar'
import { isHeaderlessPath } from '../_utils/headerPaths'
import { SkeletonHeader } from '../Skeleton'
import type { HeaderProps } from '../types'

/** No bar on the sign-in screens; its skeleton until the session is known. */
export function ClientSide({ navItems, navCategories = [] }: HeaderProps): React.JSX.Element | null {
  const path = usePathname()
  const globalStore = useStore()

  if (isHeaderlessPath(path)) return null
  if (!globalStore.isLoginChecked) return <SkeletonHeader />
  return <HeaderBar navItems={navItems} navCategories={navCategories} />
}
