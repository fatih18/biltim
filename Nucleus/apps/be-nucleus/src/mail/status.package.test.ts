import { afterEach, describe, expect, it } from 'bun:test'
import { MAIL_PACKAGES, isPackageInstalled } from './mailer'
import { fakeRuntime, mailWorld } from './mailKit'
import { forgetMailRuntime } from './runtime'
import { mailStatus } from './status'
import { BACKLOG, CALLERS, status } from './statusKit'

afterEach(() => forgetMailRuntime())

describe('the package of the switched-on provider', () => {
  it('reports it as missing while the Azure values are filled in: a provider is on but cannot start, and none is named', async () => {
    const { outcome } = await status('u-ce', { available: false, provider: 'azure', sender: '' }, false)
    expect(outcome.body.data).toMatchObject({
      available: false,
      providerConfigured: true,
      packageInstalled: false,
      packageName: '@azure/communication-email',
      provider: null,
      activeProvider: 'azure',
      senderAddress: '',
    })
  })

  it('names the package of the provider that is on: nodemailer for SMTP', async () => {
    const asked: string[] = []
    const w = mailWorld({ plans: [], callers: CALLERS, backlog: BACKLOG })
    const runtime = fakeRuntime({ available: false, provider: 'smtp' }, w.events).runtime
    const deps = { read: w.deps.sql, packageInstalled: (name: string) => (asked.push(name), false) }
    const outcome = await mailStatus({ userId: 'u-ce', runtime }, deps)
    expect(asked).toEqual(['nodemailer'])
    expect(outcome.body.data).toMatchObject({ providerConfigured: true, packageInstalled: false, packageName: 'nodemailer' })
    expect(MAIL_PACKAGES).toEqual({ azure: '@azure/communication-email', smtp: 'nodemailer', gmail: 'googleapis' })
  })

  it('reports no configured provider and asks for no package while none is switched on', async () => {
    for (const installed of [true, false]) {
      const { outcome } = await status('u-ce', { available: false, provider: null, sender: '' }, installed)
      expect(outcome.body.data).toMatchObject({ available: false, providerConfigured: false, packageInstalled: true, packageName: '' })
    }
  })

  it('reports no configured provider when the worker has not been handed the mail service at all', async () => {
    const { outcome } = await status('u-ce', null, true)
    expect(outcome.body.data).toMatchObject({ providerConfigured: false, packageInstalled: true })
  })

  it('looks the package up on every read, not once at start', async () => {
    const w = mailWorld({ plans: [], callers: CALLERS, backlog: BACKLOG })
    const runtime = fakeRuntime({ available: false, provider: 'azure' }, w.events).runtime
    let installed = false
    const deps = { read: w.deps.sql, packageInstalled: () => installed }
    expect((await mailStatus({ userId: 'u-ce', runtime }, deps)).body.data?.packageInstalled).toBe(false)
    installed = true
    expect((await mailStatus({ userId: 'u-ce', runtime }, deps)).body.data?.packageInstalled).toBe(true)
  })

  it('is asked of the real package lookup when no answer of its own is handed in', async () => {
    const w = mailWorld({ plans: [], callers: CALLERS, backlog: BACKLOG })
    const runtime = fakeRuntime({}, w.events).runtime
    const outcome = await mailStatus({ userId: 'u-ce', runtime }, { read: w.deps.sql })
    expect(outcome.body.data?.packageInstalled).toBe(isPackageInstalled('@azure/communication-email'))
  })

  it('is not reported to someone who may not read the status', async () => {
    const { outcome } = await status('u-aud', { provider: 'azure' }, false)
    expect(outcome.status).toBe(403)
    expect(outcome.body.data).toBeUndefined()
  })
})

