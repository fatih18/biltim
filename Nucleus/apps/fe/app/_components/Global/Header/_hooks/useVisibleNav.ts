import { useGetUserRole } from '@/app/_hooks/user/useGetUserRole'
import {
  canSeeMasterMenus,
  canSeeChangeLogMenu,
  canSeeIntegrationsMenu,
  canSeeSystemStatusMenu,
  canSeeUsersMenu,
  isAuditorOnlyAccount,
} from '@/app/_utils/routeAccess/menuAccess'
import type { HeaderNavCategory, HeaderNavItem } from '../types'
import {
  type NavAccess,
  normalizeRoleName,
  visibleCategories,
  visibleItems,
} from '../_utils/navAccess'

/*
 * The menu the signed-in account may see. The rules live in
 * _utils/routeAccess/menuAccess, the same ones the route gate reads; the godmin
 * counts through `isGod` too, not only through a role named "godmin" (R27).
 * Nothing is shown while the roles are still loading.
 */
export function useVisibleNav(
  navItems: HeaderNavItem[],
  navCategories: HeaderNavCategory[]
): { categories: HeaderNavCategory[]; items: HeaderNavItem[] } {
  const { roleName, roles, isGod, isLoading } = useGetUserRole()
  const roleNames = [roleName ?? '', ...(roles ?? []).map((role) => role?.name ?? '')]
    .filter(Boolean)
    .map(normalizeRoleName)

  const access: NavAccess = {
    canSeeUsers: !isLoading && canSeeUsersMenu(roleNames, isGod),
    canSeeMaster: !isLoading && canSeeMasterMenus(roleNames, isGod),
    canSeeIntegrations: !isLoading && canSeeIntegrationsMenu(roleNames, isGod),
    canSeeSystemStatus: !isLoading && canSeeSystemStatusMenu(roleNames, isGod),
    canSeeChangeLog: !isLoading && canSeeChangeLogMenu(roleNames, isGod),
    isAuditorOnly: !isLoading && isAuditorOnlyAccount(roleNames, isGod),
  }

  return {
    categories: visibleCategories(navCategories, access),
    items: visibleItems(navItems, access),
  }
}
