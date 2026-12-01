/**
 * The six audit events the customer wants told (note of 30.11.2026, row 76),
 * for the mail worker (`src/mail`) and the bell worker (`src/notices`) alike.
 *
 *   created         1. a plan was created
 *   date_changed    2. a plan's date was changed
 *   completed       3. Merkez Ekip approved the audit
 *   submitted       4. the auditors finished and sent it for approval
 *   edited          5. an audit waiting for approval was edited
 *   single_finding  6. a single finding was raised outside a planned audit
 *
 * `created` and `completed` keep their own paths (a marker on the plan, bell
 * source `plan-created:<id>` / `plan-completed:<id>`); the other four are found
 * by `sources.ts` and their dedupe key is one text, the bell notification's
 * `source`: `<prefix>[-<variant>]:<plan or finding id>`. The frontend bell reads
 * the target id as the part after the last colon, so the variant lives in the
 * prefix, lowercase letters, digits, `-` and `_` only.
 */
export type EventKind = 'created' | 'date_changed' | 'completed' | 'submitted' | 'edited' | 'single_finding'

/** The four events that are looked up by `sources.ts` (the other two are the original plan mails). */
export type LookedUpKind = 'date_changed' | 'submitted' | 'edited' | 'single_finding'

export const LOOKED_UP_KINDS: readonly LookedUpKind[] = ['date_changed', 'submitted', 'edited', 'single_finding']

/** `main.notifications.type` of each event; the bell's clickable rows are built around these names. */
export const BELL_TYPE: Record<EventKind, string> = {
  created: 'plan_created',
  date_changed: 'plan_date_changed',
  completed: 'plan_completed',
  submitted: 'audit_submitted',
  edited: 'audit_edited',
  single_finding: 'single_finding_created',
}

/** What the log calls each event. */
export const EVENT_TR: Record<LookedUpKind, string> = {
  date_changed: 'tarih değişikliği',
  submitted: 'onaya gönderilen denetim',
  edited: 'düzenlenen denetim',
  single_finding: 'tekil bulgu',
}

/** The window of a new event and the quiet time an edit burst needs before it is announced. */
export const EVENT_EDIT_QUIET_SECONDS = 90

/** An edit within this long after the submission is the submission itself still being written, not an edit. */
export const EVENT_EDIT_GRACE_SECONDS = 30

/** One event found by `sources.ts`: the plan or finding it is about and its dedupe key. */
export type FoundEvent = { id: string; sourceKey: string }
