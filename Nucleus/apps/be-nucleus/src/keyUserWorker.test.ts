import { afterEach, describe, expect, it } from 'bun:test'
import type { KeyUserSync } from './keyUsers'
import { type KeyUserTimers, createKeyUserTicker, startKeyUserSync, stopKeyUserSync } from './keyUserWorker'

afterEach(async () => {
  await stopKeyUserSync()
})

const EMPTY: KeyUserSync = { adopted: [], granted: [], revoked: [] }

function fakeTimers() {
  const every: Array<{ run: () => void; ms: number; cancelled: boolean }> = []
  const timers: KeyUserTimers = {
    every: (run, ms) => {
      const timer = { run, ms, cancelled: false }
      every.push(timer)
      return () => void (timer.cancelled = true)
    },
  }
  return { timers, every }
}

function logs() {
  const lines: string[] = []
  return { lines, log: { info: (l: string) => void lines.push(l), error: (l: string) => void lines.push(l) } }
}

describe('the key-user worker', () => {
  it('runs one pass on a tick, every 60 seconds', async () => {
    let passes = 0
    const t = fakeTimers()
    const ticker = startKeyUserSync({
      sync: async () => {
        passes += 1
        return EMPTY
      },
      timers: t.timers,
      log: logs().log,
    })
    expect(t.every.map((x) => x.ms)).toEqual([60_000])
    t.every[0]?.run()
    await ticker.settled()
    expect(passes).toBe(1)
  })

  it('skips a tick while the previous pass is still running', async () => {
    let passes = 0
    let release: () => void = () => undefined
    const hold = new Promise<void>((resolve) => {
      release = resolve
    })
    const ticker = createKeyUserTicker({
      sync: async () => {
        passes += 1
        await hold
        return EMPTY
      },
      log: logs().log,
    })
    const first = ticker.tick()
    expect(await ticker.tick()).toBeNull()
    expect(passes).toBe(1)
    release()
    await first
    await ticker.tick()
    expect(passes).toBe(2)
  })

  it('logs a failing pass and keeps ticking', async () => {
    let passes = 0
    const l = logs()
    const ticker = createKeyUserTicker({
      sync: async () => {
        passes += 1
        if (passes === 1) throw new Error('db down')
        return { adopted: [], granted: ['u1'], revoked: [] }
      },
      log: l.log,
    })
    expect(await ticker.tick()).toBeNull()
    expect((await ticker.tick())?.granted).toEqual(['u1'])
    expect(l.lines[0]).toContain('[anahtar kullanici] eşitleme başarısız: db down')
    expect(l.lines[1]).toContain('[anahtar kullanici]')
    expect(l.lines[1]).toContain('u1')
  })

  it('logs nothing for a pass that changed nothing', async () => {
    const l = logs()
    await createKeyUserTicker({ sync: async () => EMPTY, log: l.log }).tick()
    expect(l.lines).toEqual([])
  })

  it('starts no further pass after stop, and cancels the timer', async () => {
    let passes = 0
    const t = fakeTimers()
    const ticker = startKeyUserSync({
      sync: async () => {
        passes += 1
        return EMPTY
      },
      timers: t.timers,
      log: logs().log,
    })
    await stopKeyUserSync()
    expect(t.every[0]?.cancelled).toBe(true)
    expect(await ticker.tick()).toBeNull()
    expect(passes).toBe(0)
  })

  it('keeps the one worker of the process when started twice', () => {
    const t = fakeTimers()
    const first = startKeyUserSync({ sync: async () => EMPTY, timers: t.timers, log: logs().log })
    expect(startKeyUserSync({ timers: t.timers })).toBe(first)
    expect(t.every).toHaveLength(1)
  })
})

describe('wiring', () => {
  const read = (path: string) => Bun.file(new URL(path, import.meta.url)).text()

  it('index.ts starts the worker after the boot fixes and stops it before the pool closes', async () => {
    const source = await read('./index.ts')
    expect(source).toContain("import { startKeyUserSync, stopKeyUserSync } from './keyUserWorker'")
    expect(source).toMatch(/await applyBootFixes\(\)[\s\S]*startKeyUserSync\(\)/)
    expect(source).toMatch(/onStop: \[[^\]]*stopKeyUserSync, closePool\]/)
  })

  it('boot.ts adopts at boot; the worker never adopts', async () => {
    expect(await read('./boot.ts')).toContain('syncKeyUsers(undefined, { adopt: true })')
    expect(await read('./keyUserWorker.ts')).not.toContain('adopt')
  })
})
