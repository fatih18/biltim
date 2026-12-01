import type { Condition } from '@/app/_utils/readAllPages'

/**
 * A condition of the tab's plan query: a plain one, or an `or` / `and` group of
 * them. The scope of an auditor is such a group (their teams OR their locations).
 */
export type TabCondition = Condition | { operator: 'or' | 'and'; value: readonly TabCondition[] }
