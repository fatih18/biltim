import { fakeRuntime, mailWorld, type RuntimeOptions } from './mailKit'
import { mailStatus } from './status'

/** Callers, the counted backlog and a one-call status read for the mail status tests (status*.test.ts). */

export const CALLERS = {
  'u-ce': { roles: ['Content Manager Core Team'] },
  'u-sa': { roles: ['Super Admin'] },
  'u-god': { god: true, roles: [] },
  'u-mgr': { roles: ['Manager'] },
  'u-aud': { roles: ['Auditor'] },
  'u-fm': { roles: ['Field Manager'] },
}

// The fake database answers every counting statement with this one row: each query reads the columns it asks for.
export const BACKLOG = {
  pending_invitations: '2',
  pending_completions: '1',
  failed_invitations: '1',
  failed_completions: '0',
  expired_invitations: '4',
  expired_completions: '1',
}

export function status(userId: string | null, runtimeOptions: RuntimeOptions | null = { provider: 'azure' }, packageInstalled = true) {
  const w = mailWorld({ plans: [], callers: CALLERS, backlog: BACKLOG })
  const runtime = runtimeOptions ? fakeRuntime(runtimeOptions, w.events).runtime : null
  return mailStatus({ userId, runtime }, { read: w.deps.sql, packageInstalled: () => packageInstalled }).then((outcome) => ({
    outcome,
    calls: w.calls,
  }))
}
