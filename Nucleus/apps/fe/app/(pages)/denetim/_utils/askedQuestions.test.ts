import { describe, expect, it } from 'bun:test'
import type { Question } from '../constants'
import { askedQuestions } from './askedQuestions'

const q = (id: string, isActive?: boolean): Question => ({
  id,
  stepCode: 'S1',
  order: 1,
  text: id,
  maxScore: 10,
  requireExplanation: true,
  isActive,
})

describe('askedQuestions', () => {
  it('leaves out a switched-off question', () => {
    const all = [q('S1-Q1', true), q('S1-Q2', false), q('S1-Q3')]
    expect(askedQuestions(all, undefined).map((x) => x.id)).toEqual(['S1-Q1', 'S1-Q3'])
  })

  it('keeps one the corrected audit had answered', () => {
    const all = [q('S1-Q1', true), q('S1-Q2', false)]
    expect(askedQuestions(all, new Map([['S1-Q2', 'good']]))).toBe(all)
  })

  it('returns the same list when nothing is left out', () => {
    const all = [q('S1-Q1', true)]
    expect(askedQuestions(all, undefined)).toBe(all)
  })
})
