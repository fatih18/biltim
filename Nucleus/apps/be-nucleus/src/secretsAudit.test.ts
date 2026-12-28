import { describe, expect, test } from 'bun:test'
import { applySecretsAudit, installSecretsAudit, SECRETS_AUDIT_STATEMENTS } from './secretsAudit'

describe('secrets audit trigger', () => {
  test('the log row never takes the value, its encrypted form or its preview', () => {
    const body = SECRETS_AUDIT_STATEMENTS[0] ?? ''
    const written = body.slice(body.indexOf('place :='))
    for (const column of ['value_enc', 'previous_enc', 'preview']) expect(written).not.toContain(column)
    expect(written).toContain('exception when others')
  })

  test('installs nothing while the table is missing', async () => {
    const ran: string[] = []
    const installed = await installSecretsAudit(async (text) => {
      ran.push(text)
      return [{ ready: false }]
    })
    expect(installed).toBe(false)
    expect(ran).toHaveLength(1)
  })

  test('tries again until the table is there', async () => {
    let calls = 0
    const queued: Array<() => void> = []
    const lines: string[] = []
    const boot = {
      install: async () => ++calls === 3,
      later: (run: () => void) => queued.push(run),
      log: { error: (l: string) => lines.push(l) },
    }
    await applySecretsAudit(boot)
    for (let next = queued.shift(); next; next = queued.shift()) {
      next()
      await Bun.sleep(0)
    }
    expect(calls).toBe(3)
    expect(lines).toHaveLength(0)
  })

  test('gives up with one line and never throws', async () => {
    const lines: string[] = []
    await applySecretsAudit(
      { install: () => Promise.reject(new Error('kilit')), later: () => {}, log: { error: (l) => lines.push(l) } },
      0
    )
    expect(lines).toHaveLength(1)
    expect(lines[0]).toContain('kilit')
  })
})
