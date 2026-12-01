import type { HomeTabKey } from './tabStatus'

/** What the address asks the home page to show: a tab and a plan to bring into view. */
export type HomeFocus = { tab: HomeTabKey | null; planId: string | null }

const TABS: readonly HomeTabKey[] = ['upcoming', 'approval', 'completed']
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Reads `?tab=` and `?planId=`; anything that is not a known tab or a UUID is ignored. */
export function parseHomeFocus(search: string): HomeFocus {
  const params = new URLSearchParams(search)
  const tab = params.get('tab')
  const planId = params.get('planId')?.trim() ?? ''
  return {
    tab: TABS.find((t) => t === tab) ?? null,
    planId: UUID.test(planId) ? planId.toLowerCase() : null,
  }
}

export type FocusStep = 'clear' | 'wait' | 'done' | 'scroll' | 'missing'

/**
 * What to do about the plan the address names. Nothing happens until the
 * list of the right tab has loaded; each address is handled once, so a
 * refresh of the list does not scroll the page back.
 */
export function focusStep(input: {
  planId: string | null
  ready: boolean
  found: boolean
  handledKey: number | null
  focusKey: number
}): FocusStep {
  if (!input.planId) return 'clear'
  if (!input.ready) return 'wait'
  if (input.handledKey === input.focusKey) return 'done'
  return input.found ? 'scroll' : 'missing'
}

/** DOM attribute that marks every row of a plan (a plan done on another day has two rows). */
export const PLAN_ROW_ATTR = 'data-plan-row'

/** Classes of the briefly highlighted row; the transition is skipped under reduced motion. */
export const FOCUS_ROW_CLASS =
  'bg-amber-50 ring-2 ring-inset ring-amber-400 dark:bg-amber-400/10 dark:ring-amber-300'

/** How many plans one tab loads; a plan further down is "not on the first page". */
export const PLAN_PAGE_LIMIT = 50

/** Said when the plan a notification names is not on the loaded list of its tab. */
export const PLAN_FOCUS_MISSING_TEXT =
  'Bu plan bu sekmede görünmüyor (durumu değişmiş ya da ilk 50 kaydın dışında olabilir).'

/**
 * Whether opening the address on the tab already showing needs its own list
 * read: not while the first load is still pending, which brings the list anyway.
 */
export function focusNeedsRefetch(input: { planId: string | null; sameTab: boolean; firstLoadSettled: boolean }): boolean {
  return !!input.planId && input.sameTab && input.firstLoadSettled
}
