import { describe, expect, it } from 'bun:test'
import type { PageStarter } from '@/app/_utils/readAllPages'
import { bodyOf } from './pageSource'
import { readSentParts } from './readSentParts'
import {
  alreadySentOf,
  changedSinceSentText,
  forgetPendingSend,
  type PendingSend,
  type PendingSendStore,
  recallPendingSend,
  rememberPendingSend,
} from './resumeSend'

const scoreBody = {
  total_score: '80.00',
  score_s1: '20.00',
  score_s2: '20.00',
  score_s3: '20.00',
  score_s4: '20.00',
  score_s5: '0.00',
}
const ratings = new Map<string, string | null>([['q1', 'good'], ['q2', 'bad'], ['q3', 'medium']])
const audit = { id: 'a1', total_score: '80', score_s1: 20, score_s2: 20, score_s3: 20, score_s4: 20, score_s5: 0 }

describe('going on with a save that was cut off', () => {
  it('skips the answers and findings that are already there', () => {
    const sent = { audit, answers: [{ question_id: 'q1', rating: 'good' }, { question_id: 'q2', rating: 'bad' }], findings: [{ question_id: 'q2' }] }
    const already = alreadySentOf(sent, { scoreBody, ratings })
    expect([...(already?.answers ?? [])]).toEqual(['q1', 'q2'])
    expect([...(already?.findings ?? [])]).toEqual(['q2'])
  })

  it('stops when the score or a saved answer is no longer what the form says', () => {
    expect(alreadySentOf({ audit: { ...audit, total_score: 75 }, answers: [], findings: [] }, { scoreBody, ratings })).toBeNull()
    const other = [{ question_id: 'q1', rating: 'medium' }]
    expect(alreadySentOf({ audit, answers: other, findings: [] }, { scoreBody, ratings })).toBeNull()
    expect(changedSinceSentText(audit)).toContain('80.00 puanla')
  })
})

describe('the remembered submission id', () => {
  const rows = new Map<string, PendingSend>()
  const store: PendingSendStore = {
    read: async (key) => rows.get(key) ?? null,
    write: async (key, value) => void rows.set(key, value),
    remove: async (key) => void rows.delete(key),
  }

  it('is kept per plan until the send is over', async () => {
    await rememberPendingSend(store, { planId: 'p1', submissionId: 's1' })
    expect(await recallPendingSend(store, 'p1')).toBe('s1')
    expect(await recallPendingSend(store, 'p2')).toBeNull()
    await forgetPendingSend(store, 'p1')
    expect(await recallPendingSend(store, 'p1')).toBeNull()
  })

  it('never fails a save when the store is closed', async () => {
    const closed = async (): Promise<never> => {
      throw new Error('store closed')
    }
    const broken: PendingSendStore = { read: closed, write: closed, remove: closed }
    await rememberPendingSend(broken, { planId: 'p1', submissionId: 's1' })
    await forgetPendingSend(broken, 'p1')
    expect(await recallPendingSend(broken, 'p1')).toBeNull()
  })
})

describe('reading what the first attempt left', () => {
  const answering = (rows: object[]): PageStarter => (request) =>
    request.onAfterHandle({ data: rows, pagination: { page: 1, limit: 200, total: rows.length, totalPages: 1, hasNext: false } })
  const failing: PageStarter = (request) => request.onErrorHandle({ message: 'no answer' })

  it('hands on only this audit’s rows', async () => {
    const parts = await readSentParts({
      startAudits: answering([audit]),
      startAnswers: answering([{ id: '1', audit_id: 'a1', question_id: 'q1' }, { id: '2', audit_id: 'a2', question_id: 'q2' }]),
      startFindings: answering([]),
      auditId: 'a1',
    })
    expect(parts?.answers.map((row) => row.question_id)).toEqual(['q1'])
  })

  it('is null when a part cannot be read, never a partial answer', async () => {
    const parts = await readSentParts({ startAudits: answering([audit]), startAnswers: failing, startFindings: answering([]), auditId: 'a1' })
    expect(parts).toBeNull()
  })
})

describe('the page', () => {
  it('remembers the id before the audit is posted and looks for its own audit when refused', () => {
    const body = bodyOf('submitForm')
    const remember = body.indexOf('await rememberPendingSend(')
    expect(remember).toBeGreaterThan(0)
    expect(remember).toBeLessThan(body.indexOf('ADD_FIVE_S_AUDIT?.start'))
    expect(body).toContain('await findAuditOfSubmission(clientSubmissionId)')
  })

  it('sends only what is missing', () => {
    const body = bodyOf('finishSentAudit')
    expect(body).toContain('!sent.answers.has(row.question_id)')
    expect(body).toContain('!sent.findings.has(ans.questionId)')
  })
})
