'use client'

import type React from 'react'
import { DesktopCategoryLink } from '../DesktopCategoryLink'
import { DesktopCategoryMenu } from '../DesktopCategoryMenu'
import { DesktopNavItem } from '../DesktopNavItem'
import type { NavEntriesProps } from './types'

/**
 * The entries of the desktop navigation, rendered straight into the header's
 * <nav> so its entrance animation staggers them one by one.
 */
export function DesktopNavEntries({ categories, items }: NavEntriesProps): React.JSX.Element {
  if (categories.length === 0) {
    return (
      <>
        {items.map((item) => (
          <DesktopNavItem key={item.id} item={item} />
        ))}
      </>
    )
  }

  return (
    <>
      {categories.map((category) =>
        !category.items?.length && category.href ? (
          <DesktopCategoryLink key={category.id} category={category} href={category.href} />
        ) : (
          <DesktopCategoryMenu key={category.id} category={category} />
        )
      )}
    </>
  )
}
