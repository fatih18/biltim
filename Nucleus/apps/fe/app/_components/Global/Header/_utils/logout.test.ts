import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import * as offlineIdentity from '@/app/_utils/offlineIdentity'

const toastErrors: string[] = []
mock.module('sonner', () => ({ toast: { error: (message: string) => toastErrors.push(message) } }))
mock.module('@/app/_utils/offlineIdentity', () => ({
  ...offlineIdentity,
  forgetSignedInUser: async () => undefined,
}))

const { startLogout } = await import('./logout')

type Handlers = { onAfterHandle?: () => void; onErrorHandle?: (error: { message: string } | null) => void }
type Outcome = 'ok' | 'error' | 'offline'

const OFFLINE_ERROR = { message: 'Failed to fetch' }
const SERVER_ERROR = { message: 'Session already closed' }

function fakeStep(name: string, calls: string[], outcome: Outcome) {
  return {
    start: (options: Handlers) => {
      calls.push(name)
      if (outcome === 'ok') options.onAfterHandle?.()
      else options.onErrorHandle?.(outcome === 'offline' ? OFFLINE_ERROR : SERVER_ERROR)
    },
  }
}

function setup() {
  const calls: string[] = []
  const pushed: string[] = []
  const store = { user: undefined, isLoginChecked: true }
  const router = { push: (href: string) => pushed.push(href) }
  return { calls, pushed, store, router }
}

function setOnline(value: boolean) {
  Object.defineProperty(globalThis.navigator, 'onLine', { value, configurable: true })
}

const quiet = console.error
beforeEach(() => {
  toastErrors.length = 0
  setOnline(true)
  console.error = () => undefined
})
afterEach(() => {
  console.error = quiet
})

describe('startLogout', () => {
  test('offline: no request at all, the user is told and stays signed in', () => {
    setOnline(false)
    const { calls, pushed, store, router } = setup()
    startLogout(
      { LOGOUT_V2: fakeStep('local', calls, 'ok'), KURUMSAL_LOGOUT: fakeStep('corporate', calls, 'ok') },
      store,
      router
    )
    expect(calls).toEqual([])
    expect(pushed).toEqual([])
    expect(store.isLoginChecked).toBe(true)
    expect(toastErrors).toHaveLength(1)
  })

  test('corporate step ok, then the local sign-out', () => {
    const { calls, pushed, store, router } = setup()
    startLogout(
      { LOGOUT_V2: fakeStep('local', calls, 'ok'), KURUMSAL_LOGOUT: fakeStep('corporate', calls, 'ok') },
      store,
      router
    )
    expect(calls).toEqual(['corporate', 'local'])
    expect(pushed).toEqual(['/login'])
    expect(store.isLoginChecked).toBe(false)
    expect(toastErrors).toEqual([])
  })

  test('a corporate step error that is not offline still signs out', () => {
    const { calls, pushed, store, router } = setup()
    startLogout(
      { LOGOUT_V2: fakeStep('local', calls, 'ok'), KURUMSAL_LOGOUT: fakeStep('corporate', calls, 'error') },
      store,
      router
    )
    expect(calls).toEqual(['corporate', 'local'])
    expect(pushed).toEqual(['/login'])
  })

  test('a corporate step that failed because the device is offline does not sign out', () => {
    const { calls, pushed, store, router } = setup()
    startLogout(
      { LOGOUT_V2: fakeStep('local', calls, 'ok'), KURUMSAL_LOGOUT: fakeStep('corporate', calls, 'offline') },
      store,
      router
    )
    expect(calls).toEqual(['corporate'])
    expect(pushed).toEqual([])
    expect(store.isLoginChecked).toBe(true)
    expect(toastErrors).toHaveLength(1)
  })

  test('without the KURUMSAL_LOGOUT action it goes straight to the local sign-out', () => {
    const { calls, pushed, store, router } = setup()
    startLogout({ LOGOUT_V2: fakeStep('local', calls, 'ok') }, store, router)
    expect(calls).toEqual(['local'])
    expect(pushed).toEqual(['/login'])
  })

  test('a local sign-out error that is not offline still ends signed out, an offline one does not', () => {
    const failed = setup()
    startLogout({ LOGOUT_V2: fakeStep('local', failed.calls, 'error') }, failed.store, failed.router)
    expect(failed.pushed).toEqual(['/login'])

    const offline = setup()
    startLogout({ LOGOUT_V2: fakeStep('local', offline.calls, 'offline') }, offline.store, offline.router)
    expect(offline.pushed).toEqual([])
  })
})
