/**
 * Where an audit stands on the home list (R43).
 *
 * One row per audit. An audit done on another day than it was planned shows the
 * day it was done as the row's date, with the planned day as a small note
 * ("Plan: ..."); an audit not done yet shows its planned day. The customer asked
 * for exactly this: "yapıldığı tarihi göster, başka tekrarlı bir satır yazılmasına
 * gerek yoktur".
 *
 * The plans keep the order the server sent them (by planned date), except that a
 * plan done on another day is slotted in by the day it was done, so the list
 * reads in date order by the date each row shows.
 */

export type SortDirection = 'asc' | 'desc'

/** The three fields of a plan the listing needs. */
export type PlannedAudit = {
  id: string
  planned_date: string
  audit_id: string | null
}

export type DayEntry<P> = {
  key: string
  plan: P
  /** The day the row shows and sits under: the day the audit was done, else the planned day. */
  day: string
  /** The planned day, only when the audit was done on another day (shown as "Plan: ..."). */
  plannedDay: string | null
}

/**
 * A calendar day, `YYYY-AA-GG`, out of a date or a timestamp string.
 *
 * Both date columns are `timestamp without time zone` read in UTC, so the first
 * ten characters ARE the day. This is the string rule of the server's
 * `toDateKey`; building a `Date` here would read the day in the browser's zone
 * and move it.
 */
export function dayKey(value: string | null | undefined): string {
  const text = (value ?? '').trim()
  return /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : ''
}

/** The day this plan's audit was done, or '' when there is no audit or its day is not known. */
export function doneDayOf(plan: PlannedAudit, doneDays: Readonly<Record<string, string>>): string {
  return plan.audit_id ? dayKey(doneDays[plan.audit_id]) : ''
}

/** `a` comes before `b` in a list sorted this way. */
function comesBefore(a: string, b: string, direction: SortDirection): boolean {
  return direction === 'asc' ? a < b : a > b
}

/**
 * The plans as list entries, one per plan.
 *
 * A plan done on its planned day, or not done, keeps its place (a date edited on
 * screen keeps its row where it was). A plan done on another day is slotted in
 * before the first kept plan that lies after its done day, so it never jumps
 * ahead of rows of its own day and several of one day keep the server's order.
 */
export function listByDay<P extends PlannedAudit>(
  plans: readonly P[],
  doneDays: Readonly<Record<string, string>>,
  direction: SortDirection
): DayEntry<P>[] {
  const kept: DayEntry<P>[] = []
  const moved: DayEntry<P>[] = []

  for (const plan of plans) {
    const plannedDay = dayKey(plan.planned_date)
    const done = doneDayOf(plan, doneDays)
    if (done !== '' && done !== plannedDay) {
      moved.push({ key: plan.id, plan, day: done, plannedDay: plannedDay || null })
    } else {
      kept.push({ key: plan.id, plan, day: plannedDay, plannedDay: null })
    }
  }

  const queue = moved
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => {
      if (a.entry.day === b.entry.day) return a.index - b.index
      return comesBefore(a.entry.day, b.entry.day, direction) ? -1 : 1
    })
    .map((item) => item.entry)

  const placed: DayEntry<P>[] = []
  for (const entry of kept) {
    for (let head = queue[0]; head && comesBefore(head.day, entry.day, direction); head = queue[0]) {
      placed.push(head)
      queue.shift()
    }
    placed.push(entry)
  }
  return [...placed, ...queue]
}
