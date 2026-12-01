import { PLAN_FOCUS_MISSING_TEXT } from '../_utils/homeFocus'

/** One small line when the plan a notification names is not on the loaded list. */
export function PlanFocusNote() {
  return (
    <p
      role="status"
      className="mb-3 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-400/40 dark:bg-amber-400/10 dark:text-amber-100"
    >
      {PLAN_FOCUS_MISSING_TEXT}
    </p>
  )
}
