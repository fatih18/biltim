import type { Row, Sql } from '../db'
import { toDateKey } from '../guards/businessRules'
import { countAuditFindings } from '../mail/auditFindings'
import { buildDateChanged, buildEdited, buildSingleFinding, buildSubmitted } from '../mail/eventTexts'
import { readPlanMail, readTeamMemberIds, readUsers } from '../mail/queries'
import { resolveAudience } from '../mail/recipients'
import { numberOf, textItemsOf, textOf } from '../mail/rows'
import { buildCompletion, buildInvitation } from '../mail/texts'
import type { MailContent } from '../mail/types'
import { type EventPeople, eventPeople, readCentralIds, wantedIds } from './audience'
import type { EventKind } from './types'

/**
 * Reads what one event needs and answers it in two halves, so the mail (which
 * wants addresses) and the bell (which wants accounts) can each resolve the
 * audience their own way: the people and their accounts, and the words, which
 * name the plan's own team whether or not the team is told. `null` when the
 * plan or finding is gone.
 */
export type LoadedEvent = {
  people: EventPeople
  /** One row per account that exists: `id`, `email`, `is_active`, `first_name`, `last_name`. */
  users: Row[]
  words: (appUrl: string | null) => MailContent
}

async function loadFinding(sql: Sql, findingId: string): Promise<LoadedEvent | null> {
  const rows = await sql(
    `select f.finding_no::text as finding_no, f.description, f.finding_type, f.detected_date, f.auditor_name,
            coalesce(nullif(trim(f.location_name), ''), l.name) as location_name, l.field_manager_user_ids
       from main.five_s_findings f
       join main.five_s_audits c on c.id = f.audit_id
       left join lateral (
         select x.name, x.field_manager_user_ids from main.five_s_locations x
          where x.id = c.location_id or lower(trim(x.name)) = lower(trim(f.location_name))
          order by (x.id = c.location_id) desc nulls last limit 1) l on true
      where f.id::text = $1`,
    [findingId]
  )
  const finding = rows[0]
  if (!finding) return null
  const people = eventPeople('single_finding', {
    leaderId: '',
    memberIds: [],
    fieldManagerIds: textItemsOf(finding, 'field_manager_user_ids'),
    centralIds: await readCentralIds(sql),
    managerId: '',
  })
  return {
    people,
    users: await readUsers(sql, wantedIds(people)),
    words: (appUrl) =>
      buildSingleFinding({
        findingNo: textOf(finding, 'finding_no'),
        location: textOf(finding, 'location_name'),
        findingType: textOf(finding, 'finding_type'),
        description: textOf(finding, 'description'),
        day: toDateKey(finding.detected_date),
        auditor: textOf(finding, 'auditor_name'),
        appUrl,
      }),
  }
}

async function loadPlan(sql: Sql, kind: Exclude<EventKind, 'single_finding'>, planId: string): Promise<LoadedEvent | null> {
  const plan = await readPlanMail(sql, planId)
  if (!plan) return null
  const teamId = textOf(plan, 'team_id')
  const leaderId = textOf(plan, 'leader_user_id')
  const memberIds = teamId ? await readTeamMemberIds(sql, teamId) : []
  const people = eventPeople(kind, {
    leaderId,
    memberIds,
    fieldManagerIds: textItemsOf(plan, 'field_manager_user_ids'),
    centralIds: await readCentralIds(sql),
    managerId: textOf(plan, 'manager_user_id'),
  })
  // The words name the team even when the team is not told (submitted, for one).
  const users = await readUsers(sql, [...new Set([...wantedIds(people), ...wantedIds({ leaderId, memberIds, fieldManagerIds: [] })])])
  const location = textOf(plan, 'location_name')
  const period = textOf(plan, 'period_name')
  const auditId = textOf(plan, 'audit_row_id')
  const auditDay = toDateKey(plan.audit_date) || toDateKey(plan.planned_date)
  const score = numberOf(plan, 'total_score')
  const target = numberOf(plan, 'target_score')
  const findings = kind === 'completed' && auditId ? await countAuditFindings(sql, auditId) : null
  const { team } = resolveAudience({ leaderId, memberIds, fieldManagerIds: [], users })

  const words = (appUrl: string | null): MailContent => {
    switch (kind) {
      case 'created':
        return buildInvitation({ title: textOf(plan, 'title'), period, location, day: toDateKey(plan.planned_date), team, appUrl })
      case 'completed':
        return buildCompletion({ location, day: auditDay, score, target, findings, appUrl })
      case 'date_changed':
        return buildDateChanged({
          title: textOf(plan, 'title'),
          period,
          location,
          oldDay: toDateKey(plan.previous_planned_date),
          newDay: toDateKey(plan.planned_date),
          team,
          appUrl,
        })
      case 'submitted':
        return buildSubmitted({ period, location, day: auditDay, score, target, team, appUrl })
      case 'edited':
        return buildEdited({ period, location, day: auditDay, score, target, team, appUrl })
    }
  }
  return { people, users, words }
}

export function loadEvent(sql: Sql, kind: EventKind, subjectId: string): Promise<LoadedEvent | null> {
  return kind === 'single_finding' ? loadFinding(sql, subjectId) : loadPlan(sql, kind, subjectId)
}
