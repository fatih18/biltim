type Numbered = { externalId: string; order: number }

/**
 * The number of a step's next question: one above the highest in use. Counting
 * the questions gave a code that still belonged to another one as soon as a
 * question in the middle had been deleted, and two questions with one code
 * share their answer on the audit form.
 */
export function nextQuestionNumber(stepQuestions: readonly Numbered[]): number {
  const used = stepQuestions.flatMap((q) => [q.order, Number(/-Q(\d+)$/.exec(q.externalId)?.[1] ?? 0)])
  return Math.max(0, ...used.filter(Number.isFinite)) + 1
}
