import { describe, expect, it } from 'bun:test'
import type { Row } from '../db'
import type { QueryParam } from './caller'
import {
  AUDIT_PLACE_SQL,
  GOOD_WITH_OPEN_FINDING_MESSAGE,
  OPEN_FINDINGS_SQL,
  STORED_ANSWER_SQL,
  findingQuestion,
  goodWithOpenFindingRefusal,
} from './goodWithOpenFinding'
import { enforceBusinessRules } from './businessRules'

const AUDIT = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'
const ANSWER = 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22'

type World = { stored?: Row; place?: Row; findings?: Row[] }

function readOf(world: World) {
  const asked: string[] = []
  const read = async (text: string, params: QueryParam[]): Promise<Row[]> => {
    if (text === STORED_ANSWER_SQL) {
      asked.push('stored')
      return world.stored ? [world.stored] : []
    }
    if (text === AUDIT_PLACE_SQL) {
      asked.push('place')
      expect(params).toEqual([AUDIT])
      return world.place ? [world.place] : []
    }
    if (text === OPEN_FINDINGS_SQL) {
      asked.push('findings')
      return world.findings ?? []
    }
    throw new Error(`unexpected query: ${text}`)
  }
  return { read, asked }
}

const place = { department_name: 'Su Tesisi', location_name: null }
const open = { location_name: 'Su Tesisi', question_id: 'S1-1', description: 'x' }

describe('Sayfa 4: İyi over an open finding (POST)', () => {
  it('refuses good when the question has an open finding at the audit location', async () => {
    const { read } = readOf({ place, findings: [open] })
    const message = await goodWithOpenFindingRefusal(read, {
      answerId: '',
      body: { audit_id: AUDIT, question_id: 'S1-1', rating: 'good' },
    })
    expect(message).toBe(GOOD_WITH_OPEN_FINDING_MESSAGE)
    expect(message).toContain('İyi verilemez')
    expect(message).toContain('Bulgular ekranında kapatılmalı')
  })

  it('lets medium and bad through without reading anything', async () => {
    const { read, asked } = readOf({ place, findings: [open] })
    for (const rating of ['medium', 'bad']) {
      expect(await goodWithOpenFindingRefusal(read, { answerId: '', body: { audit_id: AUDIT, question_id: 'S1-1', rating } })).toBeUndefined()
    }
    expect(asked).toEqual([])
  })

  it('matches the location by folded spelling and by the location row name', async () => {
    const byName = readOf({ place: { department_name: null, location_name: 'ÇELİK Haddehane' }, findings: [{ ...open, location_name: ' çelik  haddehane ' }] })
    expect(await goodWithOpenFindingRefusal(byName.read, { answerId: '', body: { audit_id: AUDIT, question_id: 'S1-1', rating: 'GOOD' } })).toBe(GOOD_WITH_OPEN_FINDING_MESSAGE)
  })

  it('ignores a finding of another location, another question, or none at all', async () => {
    const body = { audit_id: AUDIT, question_id: 'S1-1', rating: 'good' }
    expect(await goodWithOpenFindingRefusal(readOf({ place, findings: [{ ...open, location_name: 'Metalografi' }] }).read, { answerId: '', body })).toBeUndefined()
    expect(await goodWithOpenFindingRefusal(readOf({ place, findings: [{ ...open, question_id: 'S1-10' }] }).read, { answerId: '', body })).toBeUndefined()
    expect(await goodWithOpenFindingRefusal(readOf({ place, findings: [] }).read, { answerId: '', body })).toBeUndefined()
  })

  it('reads an older finding that names the question only in its description', async () => {
    const old = { location_name: 'Su Tesisi', question_id: null, description: 'Soru ID: S1-1 yağ sızıntısı' }
    const body = { audit_id: AUDIT, question_id: 'S1-1', rating: 'good' }
    expect(await goodWithOpenFindingRefusal(readOf({ place, findings: [old] }).read, { answerId: '', body })).toBe(GOOD_WITH_OPEN_FINDING_MESSAGE)
    const near = { ...old, description: 'Bağlı Soru: S1-10' }
    expect(await goodWithOpenFindingRefusal(readOf({ place, findings: [near] }).read, { answerId: '', body })).toBeUndefined()
  })

  it('does nothing without a question, an audit, or a place for the audit', async () => {
    const { read } = readOf({ findings: [open] })
    expect(await goodWithOpenFindingRefusal(read, { answerId: '', body: { audit_id: AUDIT, rating: 'good' } })).toBeUndefined()
    expect(await goodWithOpenFindingRefusal(read, { answerId: '', body: { question_id: 'S1-1', rating: 'good' } })).toBeUndefined()
    expect(await goodWithOpenFindingRefusal(read, { answerId: '', body: { audit_id: AUDIT, question_id: 'S1-1', rating: 'good' } })).toBeUndefined()
  })

  it('selects only open, active findings in SQL', () => {
    expect(OPEN_FINDINGS_SQL).toContain("coalesce(status, '') <> 'closed'")
    expect(OPEN_FINDINGS_SQL).toContain('coalesce(is_active, true)')
  })
})

describe('Sayfa 4: İyi over an open finding (PUT/PATCH)', () => {
  it('refuses a correction that changes the stored rating to good', async () => {
    const { read } = readOf({ stored: { audit_id: AUDIT, question_id: 'S1-1', rating: 'bad' }, place, findings: [open] })
    expect(await goodWithOpenFindingRefusal(read, { answerId: ANSWER, body: { rating: 'good' } })).toBe(GOOD_WITH_OPEN_FINDING_MESSAGE)
  })

  it('does not re-check a write that keeps the stored rating', async () => {
    const { read, asked } = readOf({ stored: { audit_id: AUDIT, question_id: 'S1-1', rating: 'good' }, place, findings: [open] })
    expect(await goodWithOpenFindingRefusal(read, { answerId: ANSWER, body: { rating: 'good', explanation: 'x' } })).toBeUndefined()
    expect(asked).toEqual(['stored'])
  })

  it('ignores a write that sets no rating, and an unknown answer', async () => {
    const { read, asked } = readOf({ place, findings: [open] })
    expect(await goodWithOpenFindingRefusal(read, { answerId: ANSWER, body: { explanation: 'x' } })).toBeUndefined()
    expect(asked).toEqual([])
    expect(await goodWithOpenFindingRefusal(read, { answerId: ANSWER, body: { rating: 'good' } })).toBeUndefined()
  })

  it('uses the audit and question named in the body over the stored ones', async () => {
    const { read } = readOf({ stored: { audit_id: 'other', question_id: 'S9-9', rating: 'medium' }, place, findings: [open] })
    expect(await goodWithOpenFindingRefusal(read, { answerId: ANSWER, body: { rating: 'good', audit_id: AUDIT, question_id: 'S1-1' } })).toBe(GOOD_WITH_OPEN_FINDING_MESSAGE)
  })
})

describe('findingQuestion', () => {
  it('prefers the column over the description', () => {
    expect(findingQuestion({ question_id: ' S2-1 ', description: 'Soru ID: S9-9' })).toBe('S2-1')
    expect(findingQuestion({ question_id: null, description: 'Soru ID: S9-9' })).toBe('S9-9')
    expect(findingQuestion({ question_id: null, description: 'yok' })).toBe('')
  })
})

describe('wired into businessRules (before auth, camelCase body)', () => {
  it('answers 422 for POST /fiveSAuditAnswers with good over an open finding', async () => {
    const calls: string[] = []
    const read = async (text: string): Promise<Row[]> => {
      if (text === AUDIT_PLACE_SQL) return [place]
      if (text === OPEN_FINDINGS_SQL) return [open]
      calls.push(text)
      return []
    }
    const request = new Request('http://localhost:4001/fiveSAuditAnswers', { method: 'POST', headers: { cookie: 'nucleus_session_token=s1' } })
    const response = await enforceBusinessRules({
      request,
      body: { auditId: AUDIT.toUpperCase(), questionId: 'S1-1', rating: 'good' },
      read,
    })
    expect(response?.status).toBe(422)
  })
})
