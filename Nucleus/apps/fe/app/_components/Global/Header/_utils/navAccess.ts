import type { HeaderNavCategory, HeaderNavItem } from '../types'

/** What the signed-in account may see in the menu (rules: routeAccess/menuAccess). */
export type NavAccess = {
  canSeeUsers: boolean
  canSeeMaster: boolean
  canSeeIntegrations: boolean
  canSeeSystemStatus: boolean
  canSeeChangeLog: boolean
  isAuditorOnly: boolean
}

const MASTER_IDS = new Set(['ana-veri-yonetimi', 'iyilestirici-faaliyetler', 'kullanicilar'])
const USERS_SECTIONS = ['/kullanicilar', '/users']
const MASTER_SECTIONS = ['/ana-veri-yonetimi', '/iyilestirici-faaliyetler']

/** Role names compared the way the menu rules expect: trimmed, lowercase, single spaces. */
export function normalizeRoleName(value: string): string {
  return (value ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
}

function inSection(href: string | undefined, sections: string[]): boolean {
  if (!href) return false
  return sections.some((section) => href === section || href.startsWith(`${section}/`))
}

function isVisibleItem(item: HeaderNavItem, access: NavAccess): boolean {
  const isUsersItem = item.id === 'kullanicilar' || inSection(item.href, USERS_SECTIONS)
  if (isUsersItem && !access.canSeeUsers) return false
  // Entegrasyonlar (Microsoft sign-in and mail credentials): Merkez Ekip and the system account.
  if (item.id === 'entegrasyonlar' && !access.canSeeIntegrations) return false
  // Only the accounts `routeAccess` lets open the screen and the server answers.
  if (item.id === 'sistem-durumu' && !access.canSeeSystemStatus) return false
  if (item.id === 'logs' && !access.canSeeChangeLog) return false
  if (!access.canSeeMaster && (MASTER_IDS.has(item.id) || inSection(item.href, MASTER_SECTIONS))) {
    return false
  }
  return true
}

/** Madde 4: an auditor-only account does not get the Bulgular menu. */
function isVisibleCategory(category: HeaderNavCategory, access: NavAccess): boolean {
  return !(access.isAuditorOnly && (category.id === 'bulgular' || category.href === '/bulgular'))
}

export function visibleCategories(
  categories: HeaderNavCategory[],
  access: NavAccess
): HeaderNavCategory[] {
  return categories
    .filter((category) => isVisibleCategory(category, access))
    .map((category) =>
      category.items?.length
        ? { ...category, items: category.items.filter((item) => isVisibleItem(item, access)) }
        : category
    )
    // A group whose every entry is hidden would open an empty menu.
    .filter((category) => category.items === undefined || category.items.length > 0)
}

export function visibleItems(items: HeaderNavItem[], access: NavAccess): HeaderNavItem[] {
  return items.filter((item) => isVisibleItem(item, access))
}
