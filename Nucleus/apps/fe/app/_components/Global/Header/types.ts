import type React from 'react'

type HeaderNavItem = {
  id: string
  label: string
  icon: React.ReactNode
  href?: string
  onClick?: () => undefined
  badge?: number
}

type HeaderNavCategory = {
  id: string
  label: string
  icon: React.ReactNode
  href?: string // Direct link (no dropdown)
  items?: HeaderNavItem[] // Dropdown items
}

type HeaderProps = {
  navItems: HeaderNavItem[]
  navCategories?: HeaderNavCategory[]
}

type HeaderViewState = {
  isExpanded: boolean
  isProfileOpen: boolean
  activeNav: string
  /** Desktop: the category whose dropdown is open. */
  openCategory: string | null
  /** Mobile menu: the category whose items are unfolded. */
  mobileExpandedCategory: string | null
}

type HeaderViewStateUpdates = Partial<HeaderViewState>

export type {
  HeaderNavCategory,
  HeaderNavItem,
  HeaderProps,
  HeaderViewState,
  HeaderViewStateUpdates,
}
