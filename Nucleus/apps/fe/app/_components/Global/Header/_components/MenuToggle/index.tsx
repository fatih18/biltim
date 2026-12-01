'use client'

import { useHeaderStore } from '@store/headerStore'
import { Menu, X } from 'lucide-react'
import type React from 'react'
import { ICON_BUTTON } from '../../_utils/styles'

/** Opens the menu below `lg`, where the desktop navigation is hidden. */
export function MenuToggle(): React.JSX.Element {
  const headerStore = useHeaderStore()
  const isExpanded = headerStore.ui.isExpanded
  const label = isExpanded ? 'Menüyü kapat' : 'Menüyü aç'

  return (
    <button
      type="button"
      onClick={() => headerStore.updateUi({ isExpanded: !isExpanded })}
      className={`${ICON_BUTTON} lg:hidden`}
      aria-label={label}
      title={label}
      aria-expanded={isExpanded}
    >
      {isExpanded ? <X size={24} aria-hidden="true" /> : <Menu size={24} aria-hidden="true" />}
    </button>
  )
}
