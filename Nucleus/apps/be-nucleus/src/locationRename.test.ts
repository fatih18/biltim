import { describe, expect, test } from 'bun:test'
import { applyLocationRename, installLocationRename } from './locationRename'
import { LOCATION_RENAME_REPAIR_SQL, LOCATION_RENAME_STATEMENTS } from './locationRenameSql'

describe('location rename trigger', () => {
  test('installs under a lock timeout, in order', async () => {
    const ran: string[] = []
    await installLocationRename(async (text) => {
      ran.push(text)
      return []
    })
    expect(ran).toEqual(["set local lock_timeout = '5s'", ...LOCATION_RENAME_STATEMENTS])
  })

  test('writes nothing the notices or the closing date key on', () => {
    const sql = [...LOCATION_RENAME_STATEMENTS.slice(1), LOCATION_RENAME_REPAIR_SQL].join('\n')
    for (const column of ['updated_at', 'status', 'completed_at']) expect(sql).not.toContain(column)
    expect(sql).not.toContain('five_s_audit_plans')
  })

  test("an id-linked audit's findings follow it even when the name is shared, before the audit is renamed", () => {
    const follow = LOCATION_RENAME_STATEMENTS[1] ?? ''
    const own = follow.indexOf('where f.audit_id = s.id')
    expect(own).toBeGreaterThan(-1)
    expect(own).toBeLessThan(follow.indexOf('update main.five_s_audits'))
    expect(own).toBeLessThan(follow.indexOf('if by_name then'))
  })

  test('boot says what it repaired and never throws', async () => {
    const lines: string[] = []
    const log = { log: (l: string) => lines.push(l), error: (l: string) => lines.push(l) }
    await applyLocationRename({ install: async () => {}, repair: async () => 2 }, log)
    await applyLocationRename({ install: () => Promise.reject(new Error('kilit')), repair: async () => 9 }, log)
    expect(lines).toHaveLength(2)
    expect(lines[0]).toContain('2 denetime')
    expect(lines[1]).toContain('kilit')
  })
})
