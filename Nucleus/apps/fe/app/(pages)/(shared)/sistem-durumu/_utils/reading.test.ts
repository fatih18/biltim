import { describe, expect, it } from 'bun:test'
import { problemLines, problemOf, read } from './reading'

describe('read', () => {
  it('hands the answer over', async () => {
    const reading = await read((h) => h.onAfterHandle({ a: 1 })).shown
    expect(reading).toEqual({ body: { a: 1 }, problem: null, code: 200 })
  })

  it('keeps a refusal apart from an empty answer, with its body', async () => {
    const reading = await read((h) => h.onErrorHandle({ checks: { redis: 'fail' } }, 503)).shown
    expect(reading).toEqual({ body: { checks: { redis: 'fail' } }, problem: 'server', code: 503 })
    expect((await read((h) => h.onErrorHandle(null, 403)).shown).problem).toBe('forbidden')
  })

  it('gives up on silence', async () => {
    expect((await read(() => {}, 5).shown).problem).toBe('timeout')
  })

  it('stays unsettled after giving up, until the late answer', async () => {
    let answer = () => {}
    const call = read((h) => {
      answer = () => h.onAfterHandle({})
    }, 5)
    let settled = false
    call.settled.then(() => {
      settled = true
    })
    await call.shown
    expect(settled).toBe(false)
    answer()
    await call.settled
    expect(settled).toBe(true)
  })

  it('names each status', () => {
    expect([null, 401, 403, 429, 500].map(problemOf)).toEqual(['unreachable', 'signedOut', 'forbidden', 'tooMany', 'server'])
  })
})

describe('problemLines', () => {
  it('writes one sentence per reason', () => {
    expect(
      problemLines([
        { name: 'ölçümler', problem: 'forbidden' },
        { name: 'uyarılar', problem: 'forbidden' },
        { name: 'sunucu kayıtları', problem: 'forbidden' },
        { name: 'sağlık yoklaması', problem: null },
        { name: 'son bir saatin geçmişi', problem: 'timeout' },
      ])
    ).toEqual([
      'Ölçümler, uyarılar ve sunucu kayıtları okunamadı: bu hesabın yetkisi yok.',
      'Son bir saatin geçmişi okunamadı: sunucu 10 saniyede yanıt vermedi.',
    ])
  })

  it('says nothing when everything was read', () => {
    expect(problemLines([{ name: 'ölçümler', problem: null }])).toEqual([])
  })
})
