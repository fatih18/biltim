import type { Row, Sql } from '../db'
import type { QueryParam } from '../guards/caller'
import { CLAIM_EVENT_SQL, RELEASE_EVENT_SQL, RETAKE_EVENT_SQL } from '../mail/eventQueries'
import { FM1, FM2, LEADER, MEMBER, PLAN_A, TEAM_USERS, fakeLog, fakeRuntime, planRow, user } from '../mail/mailKit'
import type { PlanMailDeps } from '../mail/types'
import { INSERT_NOTICES_SQL, LOCK_NOTICE_SQL } from '../notices/queries'
import type { NoticeDeps } from '../notices/types'
import type { FoundEvent, LookedUpKind } from './types'

/** A fake database for the event tests: the candidates are handed in, the logs behave like the real ones. */

export const CENTRAL = 'c1c1c1c1-0000-4000-8000-000000000001'
export const MANAGER = 'd2d2d2d2-0000-4000-8000-000000000002'
export const FINDING = 'f3f3f3f3-0000-4000-8000-000000000003'

export const USERS: Row[] = [
  ...TEAM_USERS,
  user(CENTRAL, 'merkez@firma.example', 'Zeynep', 'Aksoy'),
  user(MANAGER, 'mudur@firma.example', 'Orhan', 'Tan'),
]

export type EventWorld = {
  /** What the candidate query finds now, per kind (the SQL itself is checked on a real Postgres). */
  found: Partial<Record<LookedUpKind, FoundEvent[]>>
  plan?: Row
  finding?: Row
  members?: string[]
  users?: Row[]
  central?: string[]
}

export const findingRow = (over: Row = {}): Row => ({
  finding_no: '27',
  description: 'Pano önünde malzeme yığılmış',
  finding_type: 'Güvenlik',
  detected_date: new Date(2026, 10, 12),
  auditor_name: 'Mehmet Demir',
  location_name: 'Haddehane 2',
  field_manager_user_ids: [FM1, FM2],
  ...over,
})

export type Notification = { user_id: string; type: string; source: string; title: string; body: string }

export function eventWorld(world: EventWorld) {
  const taken = new Map<string, { attempts: number; mailed: boolean }>()
  const notifications: Notification[] = []
  const candidateCalls: string[] = []

  const kindOfCandidates = (text: string): LookedUpKind | null => {
    if (!text.startsWith('select e.id, e.source_key from (')) return null
    if (text.includes("'plan-date-'")) return 'date_changed'
    if (text.includes("'audit-submitted-'")) return 'submitted'
    if (text.includes("'audit-edited-'")) return 'edited'
    return 'single_finding'
  }

  const sql: Sql = async (text: string, params: QueryParam[] = []) => {
    const kind = kindOfCandidates(text)
    if (kind) {
      candidateCalls.push(text)
      const bell = text.includes('main.notifications')
      return (world.found[kind] ?? [])
        .filter((e) => (bell ? !notifications.some((n) => n.source === e.sourceKey) : !taken.get(e.sourceKey)?.mailed && (taken.get(e.sourceKey)?.attempts ?? 0) < Number(params[2])))
        .map((e) => ({ id: e.id, source_key: e.sourceKey }))
    }
    if (text === CLAIM_EVENT_SQL) {
      const key = String(params[0])
      if (taken.has(key)) return []
      taken.set(key, { attempts: 0, mailed: true })
      return [{ event_key: key }]
    }
    if (text === RETAKE_EVENT_SQL) {
      const row = taken.get(String(params[0]))
      if (!row || row.mailed || row.attempts >= Number(params[1])) return []
      row.mailed = true
      return [{ event_key: String(params[0]) }]
    }
    if (text === RELEASE_EVENT_SQL) {
      const row = taken.get(String(params[0]))
      if (!row?.mailed) return []
      row.mailed = false
      row.attempts += Number(params[1])
      return [{ attempts: row.attempts }]
    }
    if (text.includes('left join main.five_s_audit_plans pp')) return world.plan ? [world.plan] : []
    if (text.includes('from main.five_s_audit_team_members')) return (world.members ?? []).map((user_id) => ({ user_id }))
    if (text.includes('join main.user_roles ur')) return (world.central ?? []).map((id) => ({ id }))
    if (text.includes('from main.users u left join main.profiles')) {
      const wanted = new Set(Array.isArray(params[0]) ? params[0] : [])
      return (world.users ?? USERS).filter((u) => wanted.has(String(u.id)))
    }
    if (text.includes('join main.five_s_audits c on c.id = f.audit_id')) return world.finding ? [world.finding] : []
    if (text === LOCK_NOTICE_SQL) return []
    if (text === INSERT_NOTICES_SQL) {
      const [recipients, title, body, type, source] = params
      const added = (Array.isArray(recipients) ? recipients : [])
        .filter((id) => !notifications.some((n) => n.user_id === id && n.source === source))
        .map((id) => ({ user_id: String(id), type: String(type), source: String(source), title: String(title), body: String(body) }))
      notifications.push(...added)
      return added.map((n) => ({ user_id: n.user_id }))
    }
    return []
  }

  const logs = fakeLog()
  const mail = fakeRuntime({}, [])
  const clock = { at: Date.UTC(2026, 10, 12, 9, 0, 0) }
  const mailDeps: PlanMailDeps = { sql, runtime: mail.runtime, appUrl: null, now: () => clock.at, retryAt: new Map<string, number>(), log: logs.log }
  const noticeDeps: NoticeDeps = {
    sql,
    transaction: (work) => work(sql),
    now: () => clock.at,
    resting: new Map<string, number>(),
    log: logs.log,
  }
  return { sql, mailDeps, noticeDeps, sent: mail.sent, notifications, taken, candidateCalls, lines: logs.lines, clock }
}

export const planWith = (over: Row = {}): Row => planRow({ id: PLAN_A, leader_user_id: LEADER, manager_user_id: MANAGER, ...over })
export { FM1, FM2, LEADER, MEMBER, PLAN_A }
