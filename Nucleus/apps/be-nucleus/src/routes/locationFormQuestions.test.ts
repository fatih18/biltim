import { describe, expect, it } from 'bun:test'
import { type SheetSource, sheetSteps } from './locationFormQuestions'

const day = (d: number) => new Date(Date.UTC(2026, 0, d))
const question = (id: string, order: number, over: Record<string, unknown> = {}) => ({
  external_id: id,
  order,
  text: `${id} metni`,
  max_score: '2.5',
  is_active: true,
  created_at: day(1),
  step_code: 'S1',
  ...over,
})
const answer = (id: string, rating: string) => ({ question_id: id, step_code: 'S1', rating, created_at: day(10) })
const source = (questions: Record<string, unknown>[], answers: Record<string, unknown>[]): SheetSource => ({
  steps: [{ code: 'S1', title: 'Ayıklama', max_score: '20', is_active: true }],
  questions,
  answers: new Map(answers.length > 0 ? [['a1', answers]] : []),
})
const rows = (s: SheetSource) => sheetSteps(s, 'a1')[0]?.rows ?? []

describe('sheetSteps', () => {
  const questions = [
    question('S1-Q1', 1),
    question('S1-Q2', 2, { is_active: false }),
    question('S1-Q3', 3, { created_at: day(20) }),
  ]

  it('keeps a switched-off question the audit answered and leaves out one added later', () => {
    const list = rows(source(questions, [answer('S1-Q1', 'good'), answer('S1-Q2', 'bad')]))
    expect(list.map((r) => [r.text, r.rating, r.points])).toEqual([
      ['S1-Q1 metni', 'İyi', 10],
      ['S1-Q2 metni', 'Kötü', 0],
    ])
  })

  it("lists today's active questions, empty, for an audit without answers", () => {
    expect(rows(source(questions, [])).map((r) => [r.text, r.rating, r.points])).toEqual([
      ['S1-Q1 metni', '', null],
      ['S1-Q3 metni', '', null],
    ])
  })

  it('keeps a question whose answer failed to save, empty, with its weight', () => {
    const four = [1, 2, 3, 4].map((n) => question(`S1-Q${n}`, n, { max_score: '5' }))
    const saved = [answer('S1-Q1', 'good'), answer('S1-Q2', 'good'), answer('S1-Q3', 'good')]
    expect(rows(source(four, saved)).map((r) => [r.text, r.rating, r.points])).toEqual([
      ['S1-Q1 metni', 'İyi', 5],
      ['S1-Q2 metni', 'İyi', 5],
      ['S1-Q3 metni', 'İyi', 5],
      ['S1-Q4 metni', '', null],
    ])
  })

  it('dates the form by when it was sent, not when an offline audit reached the server', () => {
    const late = { ...answer('S1-Q1', 'good'), answered_at: day(5), created_at: day(30) }
    const list = rows(source([question('S1-Q1', 1), question('S1-Q2', 2, { created_at: day(8) })], [late]))
    expect(list.map((r) => r.text)).toEqual(['S1-Q1 metni'])
  })

  it('does not take a later question that reuses a deleted one’s number', () => {
    const reused = [question('S1-Q1', 1), question('S1-Q2', 2, { created_at: day(20), text: 'yeni soru' })]
    const list = rows(source(reused, [answer('S1-Q1', 'good'), answer('S1-Q2', 'medium')]))
    expect(list.map((r) => [r.text, r.rating, r.points])).toEqual([
      ['S1-Q1 metni', 'İyi', null],
      ['Silinmiş soru (S1-Q2)', 'Orta', null],
    ])
  })
})
