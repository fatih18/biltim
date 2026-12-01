import { describe, expect, it } from 'bun:test'
import { runEventMails } from '../mail/eventMail'
import { runEventNotices } from '../notices/eventNotices'
import { CENTRAL, FINDING, FM1, FM2, MEMBER, PLAN_A, eventWorld, findingRow, planWith } from './eventKit'
import { eventSql } from './sources'
import type { FoundEvent, LookedUpKind } from './types'

const counts = () => ({ sent: 0, nobody: 0, lost: 0, failed: 0, waiting: 0 })
const bellCounts = () => ({ plans: 0, added: 0, nobody: 0, failed: 0, resting: 0 })
const date = (day: string, stamp: number): FoundEvent => ({ id: PLAN_A, sourceKey: `plan-date-${day}-${stamp}:${PLAN_A}` })
const submitted: FoundEvent = { id: PLAN_A, sourceKey: `audit-submitted-1000:${PLAN_A}` }
const edited: FoundEvent = { id: PLAN_A, sourceKey: `audit-edited-2000:${PLAN_A}` }
const single: FoundEvent = { id: FINDING, sourceKey: `single-finding:${FINDING}` }

const base = { plan: planWith(), members: [MEMBER], central: [CENTRAL] }

describe('recipients per event, by mail', () => {
  const to = async (kind: LookedUpKind, event: FoundEvent, extra = {}): Promise<string[]> => {
    const w = eventWorld({ ...base, ...extra, found: { [kind]: [event] } })
    await runEventMails(w.mailDeps, counts())
    const bcc = w.sent[0]?.bcc
    return Array.isArray(bcc) ? bcc : []
  }

  it('date changed: team, field managers and Merkez Ekip', async () => {
    expect(await to('date_changed', date('20261215', 1))).toEqual(['lider@firma.example', 'uye@firma.example', 'saha1@firma.example', 'saha2@firma.example', 'merkez@firma.example'])
  })

  it('sent for approval: Merkez Ekip only', async () => {
    expect(await to('submitted', submitted)).toEqual(['merkez@firma.example'])
  })

  it('edited while waiting: the team only', async () => {
    expect(await to('edited', edited)).toEqual(['lider@firma.example', 'uye@firma.example'])
  })

  it('single finding: Merkez Ekip and the field managers of the location', async () => {
    expect(await to('single_finding', single, { finding: findingRow() })).toEqual(['merkez@firma.example', 'saha1@firma.example', 'saha2@firma.example'])
  })
})

describe('the words', () => {
  it('names the old and the new date', async () => {
    const w = eventWorld({ ...base, plan: planWith({ previous_planned_date: new Date(2026, 10, 5), planned_date: new Date(2026, 10, 15) }), found: { date_changed: [date('20261115', 1)] } })
    await runEventMails(w.mailDeps, counts())
    expect(w.sent[0]?.subject).toBe('5S denetim tarihi değişti: Haddehane 2 - 15.11.2026')
    expect(w.sent[0]?.text).toContain('Önceki tarih: 05.11.2026')
    expect(w.sent[0]?.text).toContain('Yeni tarih: 15.11.2026')
  })

  it('bell: same words, type and a source that ends in the plan id', async () => {
    const w = eventWorld({ ...base, found: { submitted: [submitted] } })
    await runEventNotices(w.noticeDeps, bellCounts(), w.clock.at)
    expect(w.notifications).toHaveLength(1)
    expect(w.notifications[0]).toMatchObject({ user_id: CENTRAL, type: 'audit_submitted', source: submitted.sourceKey })
    expect(w.notifications[0]?.title).toContain('onayınızı bekliyor')
    expect(w.notifications[0]?.source).toMatch(/^[a-z][a-z0-9_-]*:[0-9a-f-]{36}$/)
  })

  it('single finding bell carries the finding id', async () => {
    const w = eventWorld({ ...base, finding: findingRow(), found: { single_finding: [single] } })
    await runEventNotices(w.noticeDeps, bellCounts(), w.clock.at)
    expect(w.notifications.map((n) => n.type)).toEqual(['single_finding_created', 'single_finding_created', 'single_finding_created'])
    expect(w.notifications[0]?.source).toBe(`single-finding:${FINDING}`)
    expect(w.notifications.map((n) => n.user_id)).toEqual([CENTRAL, FM1, FM2])
  })
})

describe('dedupe keys', () => {
  it('the same date change mails once, however often it is polled', async () => {
    const w = eventWorld({ ...base, found: { date_changed: [date('20261215', 1)] } })
    await runEventMails(w.mailDeps, counts())
    await runEventMails(w.mailDeps, counts())
    expect(w.sent).toHaveLength(1)
  })

  it('a second date change has a new key and mails again', async () => {
    const w = eventWorld({ ...base, found: { date_changed: [date('20261215', 1)] } })
    await runEventMails(w.mailDeps, counts())
    const second = eventWorld({ ...base, found: { date_changed: [date('20261215', 1), date('20261220', 2)] } })
    await runEventMails(second.mailDeps, counts())
    expect(second.sent).toHaveLength(2)
    const again = [...second.taken.keys()]
    expect(again).toEqual([`plan-date-20261215-1:${PLAN_A}`, `plan-date-20261220-2:${PLAN_A}`])
  })

  it('bell: the same change adds nothing, a second change adds again', async () => {
    const w = eventWorld({ ...base, found: { date_changed: [date('20261215', 1)] } })
    await runEventNotices(w.noticeDeps, bellCounts(), w.clock.at)
    await runEventNotices(w.noticeDeps, bellCounts(), w.clock.at)
    const first = w.notifications.length
    expect(first).toBe(5)
    w.noticeDeps.resting.clear()
    const next = eventWorld({ ...base, found: { date_changed: [date('20261215', 1), date('20261220', 2)] } })
    await runEventNotices(next.noticeDeps, bellCounts(), next.clock.at)
    expect(next.notifications.map((n) => n.source).filter((s, i, all) => all.indexOf(s) === i)).toHaveLength(2)
  })

  it('a resubmission after Reddet has its own key and tells Merkez Ekip again', async () => {
    const again: FoundEvent = { id: PLAN_A, sourceKey: `audit-submitted-5000:${PLAN_A}` }
    const w = eventWorld({ ...base, found: { submitted: [submitted, again] } })
    await runEventMails(w.mailDeps, counts())
    expect(w.sent).toHaveLength(2)
  })

  it('a send that failed is given back and tried again, then the key is spent', async () => {
    const w = eventWorld({ ...base, found: { submitted: [submitted] } })
    const failing = { ...w.mailDeps, runtime: { ...w.mailDeps.runtime, sendEmail: async () => ({ success: false, error: 'kapalı' }) } }
    const c = counts()
    await runEventMails(failing, c)
    expect(c.failed).toBe(1)
    expect(w.taken.get(submitted.sourceKey)).toEqual({ attempts: 1, mailed: false })
    w.mailDeps.retryAt.clear()
    failing.retryAt.clear()
    await runEventMails(w.mailDeps, c)
    expect(c.sent).toBe(1)
  })
})

describe('what the lookup asks the database', () => {
  const sqlOf = (kind: LookedUpKind, channel: 'bell' | 'mail'): string => eventSql(kind, channel)

  it('every event is cut to the window in UTC', () => {
    for (const kind of ['date_changed', 'submitted', 'edited', 'single_finding'] as const) {
      expect(sqlOf(kind, 'bell')).toContain("make_interval(hours => $1::int)")
      expect(sqlOf(kind, 'bell')).toContain("now() at time zone 'utc'")
    }
  })

  it('a single finding counts only under a carrier row with NO plan', () => {
    const text = sqlOf('single_finding', 'mail')
    expect(text).toContain("c.source = 'single_finding'")
    expect(text).toContain('c.plan_id is null')
  })

  it('an edit needs a stamped submission, a grace after it and a quiet period', () => {
    const text = sqlOf('edited', 'bell')
    expect(text).toContain('p.status_changed_at is not null')
    expect(text).toContain('p.status_changed_at + make_interval(secs => 30)')
    expect(text).toContain('make_interval(secs => 90)')
    expect(text).toContain("x.source is distinct from 'single_finding'")
  })

  it('an edit also sees finding writes: the audit findings and single findings raised inside it', () => {
    const text = sqlOf('edited', 'bell')
    expect(text).toContain('from main.five_s_findings f join main.five_s_audits x on x.id = f.audit_id')
    expect(text).toContain("c.source = 'single_finding' and c.plan_id = p.id")
  })

  it('a new finding fires: its created_at always counts, whatever its status became', () => {
    expect(sqlOf('edited', 'bell')).toContain('else f.created_at end')
  })

  it('an edit of an open finding fires: updated_at counts while the status is open', () => {
    expect(sqlOf('edited', 'bell')).toContain(
      "when coalesce(f.status, 'open') = 'open' then greatest(f.updated_at, f.created_at)",
    )
  })

  it('closing a finding alone fires nothing: a non-open finding contributes only its creation time, in both finding branches', () => {
    const text = sqlOf('edited', 'bell')
    expect(text.match(/coalesce\(f\.status, 'open'\) = 'open'/g)?.length).toBe(2)
    expect(text).not.toContain('greatest(f.updated_at, f.created_at) as t')
  })

  it('a date change counts only while the plan is planned or rejected', () => {
    const text = sqlOf('date_changed', 'mail')
    expect(text).toContain("p.status in ('planned', 'rejected')")
    expect(text).not.toContain('pending_approval')
  })

  it('the key of a date change carries the new date and the stamp; a submission carries its own stamp', () => {
    expect(sqlOf('date_changed', 'bell')).toContain("to_char(p.planned_date, 'YYYYMMDD')")
    expect(sqlOf('date_changed', 'bell')).toContain('p.date_changed_at')
    expect(sqlOf('submitted', 'bell')).toContain('p.status_changed_at')
  })

  it('the bell asks notifications by type, the mail asks its own log with the attempt limit', () => {
    expect(sqlOf('submitted', 'bell')).toContain("n.type = 'audit_submitted'")
    expect(sqlOf('submitted', 'mail')).toContain('main.five_s_event_mails')
    expect(sqlOf('submitted', 'mail')).toContain('m.attempts >= $3::int')
  })
})

describe('nobody to tell', () => {
  it('sends nothing, gives the event back and rests it, so a recipient who appears later still gets it', async () => {
    const w = eventWorld({ plan: planWith(), central: [], found: { submitted: [submitted] } })
    const c = counts()
    await runEventMails(w.mailDeps, c)
    expect(c.nobody).toBe(1)
    expect(w.sent).toEqual([])
    await runEventMails(w.mailDeps, c)
    expect(c.nobody).toBe(1)
    expect(c.waiting).toBe(1)
  })
})

