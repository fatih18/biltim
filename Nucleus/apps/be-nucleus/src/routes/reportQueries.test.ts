import { describe, expect, it } from 'bun:test'
import { DASHBOARD_PHOTO_HINT, PHOTO_COLUMNS, PHOTO_HINT } from './photoReport'
import { byFindingTypeSql, FINDING_PLACE, LIVE_AUDIT, LIVE_FINDING, overdueActionsSql, planComplianceSql } from './reportQueries'

describe('FINDING_PLACE', () => {
  it('falls back to the audit’s department when the finding’s own place is empty or blank', () => {
    expect(FINDING_PLACE).toBe(`coalesce(nullif(trim(f.location_name), ''), a.department_name)`)
  })
})

describe('overdueActionsSql', () => {
  const where = 'f.is_active = true AND f.location_name = ANY($1::text[])'

  it('prints the place with the audit fallback, so the cell is not NULL or blank (R47 c)', () => {
    const sql = overdueActionsSql(where, 2, false)
    expect(sql).toContain(`${FINDING_PLACE} AS location_name`)
    expect(sql).toContain('LEFT JOIN five_s_audits a ON a.id = f.audit_id')
    expect(sql).not.toContain('f.finding_type, f.location_name')
  })

  it('counts days against the plant’s today and keeps the filter, every unclosed status and the screen cap', () => {
    const sql = overdueActionsSql(where, 2, false)
    expect(sql).toContain('($2::date - f.due_date)::int AS overdue_days')
    expect(sql).toContain('f.due_date < $2::date')
    expect(sql).toContain(`WHERE ${where} AND f.status <> 'closed'`)
    expect(sql).toContain('LIMIT 500')
    const used = new Set([...sql.matchAll(/\$(\d+)/g)].map((m) => Number(m[1])))
    expect([...used].sort()).toEqual([1, 2])
  })

  it('sends days as text and the count before the cap', () => {
    const sql = overdueActionsSql(where, 2, false)
    expect(sql).toContain("to_char(f.due_date, 'YYYY-MM-DD') AS due_date")
    expect(sql).toContain("to_char(f.detected_date, 'YYYY-MM-DD') AS detected_date")
    expect(sql).toContain('count(*) OVER ()::int AS overdue_total')
  })

  it('does not cut the Excel', () => {
    expect(overdueActionsSql(where, 2, true)).not.toContain('LIMIT')
  })

  it('selects no photo column for the JSON, and all six for the Excel', () => {
    expect(overdueActionsSql(where, 2, false)).not.toContain('photo_')
    const withPhotos = overdueActionsSql(where, 2, true)
    for (const column of PHOTO_COLUMNS.split(', ')) expect(withPhotos).toContain(column)
    expect(PHOTO_COLUMNS.split(', ').length).toBe(6)
  })
})

describe('photo hints', () => {
  it('lets the findings sheets narrow by place, status and date range', () => {
    for (const word of ['lokasyon', 'durum', 'tarih aralığı']) expect(PHOTO_HINT).toContain(word)
  })

  it('offers the dashboard only what it takes: a date range', () => {
    expect(DASHBOARD_PHOTO_HINT).toContain('tarih aralığı')
    expect(DASHBOARD_PHOTO_HINT).not.toContain('lokasyon')
    expect(DASHBOARD_PHOTO_HINT).not.toContain('durum')
  })
})

describe('LIVE_AUDIT', () => {
  it('keeps audits without a plan and audits whose plan is still there, active and not cancelled', () => {
    expect(LIVE_AUDIT).toContain('a.plan_id IS NULL')
    expect(LIVE_AUDIT).toContain('live_p.id = a.plan_id')
    expect(LIVE_AUDIT).toContain("coalesce(live_p.is_active, true)")
    expect(LIVE_AUDIT).toContain("<> 'cancelled'")
  })

  it('carries no placeholder of its own, so it fits any query that names the audit `a`', () => {
    expect(LIVE_AUDIT).not.toMatch(/\$\d/)
  })
})

describe('LIVE_FINDING', () => {
  it('keeps findings without an audit and findings whose audit is live and active', () => {
    expect(LIVE_FINDING).toContain('f.audit_id IS NULL')
    expect(LIVE_FINDING).toContain('a.id = f.audit_id')
    expect(LIVE_FINDING).toContain('a.is_active = true')
    expect(LIVE_FINDING).toContain(LIVE_AUDIT)
  })

  it('carries no placeholder of its own', () => {
    expect(LIVE_FINDING).not.toMatch(/\$\d/)
  })
})

describe('byFindingTypeSql', () => {
  it('counts by type under the finding filter and names an empty type', () => {
    const sql = byFindingTypeSql('f.is_active = true AND f.location_name = ANY($1::text[])')
    expect(sql).toContain('WHERE f.is_active = true AND f.location_name = ANY($1::text[])')
    expect(sql).toContain("'Belirtilmemiş'")
    expect(sql).toContain('GROUP BY 1')
  })
})

describe('planComplianceSql', () => {
  it('takes the date window, and the manager’s places only when asked', () => {
    const dates = ' AND p.planned_date >= $2'
    expect(planComplianceSql(true, dates)).toContain('? $1::text)' + dates)
    expect(planComplianceSql(false, dates)).not.toContain('fm_l')
    expect(planComplianceSql(false, dates)).toContain(dates)
  })
})
