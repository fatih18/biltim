import { type Row, query } from '../db'
import type { Read } from '../guards/caller'

/**
 * The question rows of one audit's KYS.180 sheet.
 *
 * An audit that answered questions is printed with those, switched off since or
 * not, plus any active question that already existed then and has no answer (the
 * form requires all of them, so that row failed to save): the points are spread
 * over the set it was scored on. Questions added afterwards stay out. An audit
 * with no answers gets today's active form, empty.
 */

const RATING_TR: Record<string, string> = { good: 'İyi', medium: 'Orta', bad: 'Kötü' }
const RATING_FACTOR: Record<string, number> = { good: 1, medium: 0.5, bad: 0 }

export type SheetRow = {
  order: number | null
  text: string
  explanation: string
  rating: string
  points: number | null
}
export type SheetStep = { code: string; title: string; max: number; rows: SheetRow[] }
export type SheetSource = { steps: Row[]; questions: Row[]; answers: Map<string, Row[]> }

export async function loadSheetSource(auditIds: string[], read: Read = query): Promise<SheetSource> {
  const [steps, questions, rows] = await Promise.all([
    read(`select code, title, max_score, is_active from five_s_steps order by "order"`, []),
    read(
      `select q.external_id, q."order", q.text, q.max_score, q.is_active, q.created_at, s.code as step_code
         from five_s_questions q join five_s_steps s on s.id = q.step_id
        order by s."order", q."order", q.external_id`,
      []
    ),
    auditIds.length === 0
      ? Promise.resolve([])
      : read(
          `select audit_id, question_id, step_code, rating, explanation, answered_at, created_at from five_s_audit_answers
            where is_active and audit_id = any($1::uuid[])
            order by created_at, question_id`,
          [auditIds]
        ),
  ])
  const answers = new Map<string, Row[]>()
  for (const r of rows) {
    const key = String(r.audit_id)
    const list = answers.get(key) ?? []
    list.push(r)
    answers.set(key, list)
  }
  return { steps, questions, answers }
}

const stamp = (value: unknown) => (value instanceof Date ? value.getTime() : new Date(String(value ?? 0)).getTime())

/*
 * Ana Veri deletes a question for good and numbers the next one by count, so an
 * `external_id` can come back on a different question. One created after the
 * answer was written cannot be the question that was answered.
 */
function answeredQuestion(questions: Row[], answer: Row): Row | undefined {
  return questions
    .filter(
      (q) => String(q.external_id) === String(answer.question_id) && stamp(q.created_at) <= stamp(answer.created_at)
    )
    .sort((a, b) => stamp(b.created_at) - stamp(a.created_at))[0]
}

export function sheetSteps(source: SheetSource, auditId: string): SheetStep[] {
  const answers = source.answers.get(auditId) ?? []
  const asked = new Map<Row, Row | undefined>()
  const deleted: Row[] = []
  if (answers.length === 0) {
    for (const q of source.questions) if (q.is_active) asked.set(q, undefined)
  } else {
    for (const a of answers) {
      const q = answeredQuestion(source.questions, a)
      if (q) asked.set(q, a)
      else deleted.push(a)
    }
    // `answered_at` is when the form was sent; an offline audit's rows are created later.
    const sentAt = Math.min(...answers.map((a) => stamp(a.answered_at ?? a.created_at)))
    for (const q of source.questions)
      if (q.is_active && stamp(q.created_at) <= sentAt && !asked.has(q)) asked.set(q, undefined)
  }

  return source.steps.flatMap((step) => {
    const code = String(step.code)
    const list = source.questions.filter((q) => String(q.step_code) === code && asked.has(q))
    const gone = deleted.filter((a) => String(a.step_code) === code)
    if (!step.is_active && list.length === 0 && gone.length === 0) return []
    const max = Number(step.max_score ?? 20)
    const rawMax = list.reduce((sum, q) => sum + Number(q.max_score ?? 0), 0)
    // A deleted question took its weight with it: no row of that step can be given points.
    const scale = gone.length === 0 && rawMax > 0 ? max / rawMax : null
    const row = (q: Row | null, a: Row | undefined): SheetRow => {
      const rating = String(a?.rating ?? '')
      const factor = RATING_FACTOR[rating]
      return {
        order: q ? Number(q.order ?? 0) : null,
        text: q ? String(q.text ?? '') : `Silinmiş soru (${String(a?.question_id ?? '')})`,
        explanation: String(a?.explanation ?? ''),
        rating: RATING_TR[rating] ?? '',
        points: q && factor !== undefined && scale !== null ? Number(q.max_score ?? 0) * factor * scale : null,
      }
    }
    const rows = [...list.map((q) => row(q, asked.get(q))), ...gone.map((a) => row(null, a))]
    return [{ code, title: String(step.title ?? code), max, rows }]
  })
}
