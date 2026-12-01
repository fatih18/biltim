import type { Sql } from '../db'
import { loadEvent } from '../planEvents/load'
import type { EventKind } from '../planEvents/types'
import { type Audience, resolveAudience } from './recipients'
import type { MailContent, MailKind } from './types'

/** One mail, ready to send: who gets it, what it says, and who was left out. */
export type PlanMail = {
  recipients: string[]
  content: MailContent
  skipped: Audience['skipped']
}

/**
 * Reads the event and writes its mail. Who gets it is `planEvents/audience.ts`
 * (R76); the original two mails, the invitation (plan created) and the
 * completion (audit approved), take their kind from `MailKind`. `null` when the
 * plan or finding is gone.
 */
export async function prepareEventMail(sql: Sql, kind: EventKind, subjectId: string, appUrl: string | null): Promise<PlanMail | null> {
  const event = await loadEvent(sql, kind, subjectId)
  if (!event) return null
  const audience = resolveAudience({ ...event.people, users: event.users })
  return { recipients: audience.recipients, content: event.words(appUrl), skipped: audience.skipped }
}

export function preparePlanMail(sql: Sql, kind: MailKind, planId: string, appUrl: string | null): Promise<PlanMail | null> {
  return prepareEventMail(sql, kind === 'invitation' ? 'created' : 'completed', planId, appUrl)
}
