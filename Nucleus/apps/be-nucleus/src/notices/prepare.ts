import type { Sql } from '../db'
import { loadEvent } from '../planEvents/load'
import type { EventKind } from '../planEvents/types'
import { noticeRecipientIds } from './audience'
import { bellNotice } from './texts'
import type { NoticeKind, PreparedNotice } from './types'

/**
 * Reads the event and writes what its bell notice says, with the mail's own
 * words and reads (`planEvents/load.ts`): the same people as the mail
 * (`planEvents/audience.ts`), as accounts. With nobody to tell, the notice is
 * not even written (`recipients` is empty). `null` when the plan or finding is gone.
 */
export async function prepareEventNotice(sql: Sql, kind: EventKind, subjectId: string): Promise<PreparedNotice | null> {
  const event = await loadEvent(sql, kind, subjectId)
  if (!event) return null
  const recipients = noticeRecipientIds({ ...event.people, users: event.users })
  if (recipients.length === 0) return { recipients, title: '', body: '' }
  return { recipients, ...bellNotice(event.words(null)) }
}

export function prepareNotice(sql: Sql, kind: NoticeKind, planId: string): Promise<PreparedNotice | null> {
  return prepareEventNotice(sql, kind === 'created' ? 'created' : 'completed', planId)
}
