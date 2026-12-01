import type { HeaderNavCategory, HeaderNavItem } from '../types'

/** `/` matches only itself; every other link matches its whole section. */
export function isPathActive(path: string, href?: string): boolean {
  if (!href) return false
  return href === '/' ? path === '/' : path.startsWith(href)
}

export function isCategoryActive(path: string, category: HeaderNavCategory): boolean {
  if (category.href) return isPathActive(path, category.href)
  return category.items?.some((item) => isPathActive(path, item.href)) ?? false
}

/**
 * The menu entry the current address belongs to: a plain category link, else an
 * item inside a category, else a flat item. First match wins.
 */
export function activeNavIdFor(
  path: string,
  categories: HeaderNavCategory[],
  items: HeaderNavItem[]
): string | null {
  for (const category of categories) {
    if (category.href && !category.items && isPathActive(path, category.href)) return category.id
    const match = category.items?.find((item) => isPathActive(path, item.href))
    if (match) return match.id
  }
  return items.find((item) => isPathActive(path, item.href))?.id ?? null
}
