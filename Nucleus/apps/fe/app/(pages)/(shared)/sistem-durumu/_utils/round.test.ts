import { describe, expect, it } from 'bun:test'
import type { Handlers } from './reading'
import { readRound } from './round'

const answers = (sent: string[], name: string) => (h: Handlers) => {
  sent.push(name)
  h.onAfterHandle({ name })
}

describe('readRound', () => {
  it('sends the next read only when the one before has answered', async () => {
    const sent: string[] = []
    let answer = () => {}
    const round = readRound(
      [
        (h) => {
          sent.push('first')
          answer = () => h.onAfterHandle({})
        },
        answers(sent, 'second'),
      ],
      1000
    )
    expect(sent).toEqual(['first'])
    answer()
    const { readings, latencyMs, settled } = await round
    expect(sent).toEqual(['first', 'second'])
    expect(readings.map((r) => r.problem)).toEqual([null, null])
    expect(latencyMs).not.toBeNull()
    await settled
  })

  it('leaves the rest unsent after silence and settles only on the late answer', async () => {
    const sent: string[] = []
    let answer = () => {}
    const round = await readRound(
      [
        answers(sent, 'first'),
        (h) => {
          answer = () => h.onErrorHandle(null, 500)
        },
        answers(sent, 'third'),
      ],
      5
    )
    expect(sent).toEqual(['first'])
    expect(round.readings.map((r) => r.problem)).toEqual([null, 'timeout', 'skipped'])
    let settled = false
    round.settled.then(() => {
      settled = true
    })
    await Bun.sleep(10)
    expect(settled).toBe(false)
    answer()
    await round.settled
    expect(settled).toBe(true)
  })
})
