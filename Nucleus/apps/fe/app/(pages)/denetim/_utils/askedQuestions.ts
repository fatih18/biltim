import type { Question } from '../constants'

/**
 * The questions the form asks: the active ones. A question switched off in Ana
 * Veri Yönetimi used to stay required, and one whose step the form does not
 * draw blocked "Formu Kaydet" without showing anywhere. A correction keeps the
 * switched-off questions its audit had answered, or the score would change.
 */
export function askedQuestions(all: Question[], answeredInAudit: ReadonlyMap<string, unknown> | undefined): Question[] {
  const asked = all.filter((q) => q.isActive !== false || answeredInAudit?.has(q.id))
  return asked.length === all.length ? all : asked
}
