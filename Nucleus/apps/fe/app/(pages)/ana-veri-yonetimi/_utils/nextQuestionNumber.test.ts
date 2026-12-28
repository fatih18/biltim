import { expect, it } from 'bun:test'
import { nextQuestionNumber } from './nextQuestionNumber'

it('numbers a new question above every one in use, also after a deletion in the middle', () => {
  expect(nextQuestionNumber([])).toBe(1)
  expect(nextQuestionNumber([{ externalId: 'S1-Q1', order: 1 }, { externalId: 'S1-Q4', order: 4 }])).toBe(5)
  expect(nextQuestionNumber([{ externalId: 'S1-Q7', order: 2 }, { externalId: 'özel', order: 3 }])).toBe(8)
})
