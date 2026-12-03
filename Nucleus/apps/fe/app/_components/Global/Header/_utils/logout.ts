import { forgetSignedInUser, looksOffline } from '@/app/_utils/offlineIdentity'
import type { StoreProps } from '@store/globalStore/types'
import { toast } from 'sonner'

/** Anything `looksOffline` can read: a thrown error, a bare string or the action layer's `{ message }`. */
type StepError = Error | string | { message?: string | null } | null | undefined

/** The part of one generated action the sign-out uses; narrow so tests can fake it. */
type LogoutStep = {
  start: (options: {
    payload: Record<string, never>
    onAfterHandle?: () => void
    onErrorHandle?: (error: StepError) => void
  }) => void
}

/** The two actions the sign-out starts. `KURUMSAL_LOGOUT` may be missing on an older action layer. */
export type LogoutActions = { LOGOUT_V2?: LogoutStep; KURUMSAL_LOGOUT?: LogoutStep }

/** The part of Next's router the sign-out uses. */
type Router = { push: (href: string) => void }

const OFFLINE_MESSAGE = 'Çıkış yapmak için internet bağlantısı gerekiyor.'

function finishLogout(globalStore: StoreProps, router: Router): undefined {
  void forgetSignedInUser()
  globalStore.user = undefined
  globalStore.isLoginChecked = false
  router.push('/login')
  return undefined
}

/*
 * Sign out through the action layer, which forwards every browser cookie and
 * applies the server's deletions (Max-Age=0); the session closes with it.
 *
 * Two steps. First the corporate sign-in (KURUMSAL_LOGOUT): the server asks the
 * identity provider to end its session using an httpOnly cookie the browser
 * already holds, then deletes that cookie. It never fails the sign-out, so both
 * of its outcomes continue to LOGOUT_V2; without the action we go straight there.
 *
 * Not while offline. The request would not reach the server: the session and
 * the httpOnly cookies would stay, and forgetting the local identity only LOOKED
 * like signing out — whoever opened the tablet once the connection came back was
 * still the previous user. The user stays signed in and is told why, whichever
 * step noticed it. Any other failure (an already closed session) still signs out
 * locally.
 */
export function startLogout(actions: LogoutActions, globalStore: StoreProps, router: Router): undefined {
  if (looksOffline()) {
    toast.error(OFFLINE_MESSAGE)
    return undefined
  }
  const signOut = () => {
    actions.LOGOUT_V2?.start({
      payload: {},
      onAfterHandle: () => finishLogout(globalStore, router),
      onErrorHandle: (error) => {
        if (looksOffline(error)) {
          toast.error(OFFLINE_MESSAGE)
          return
        }
        console.error('Logout failed:', error)
        finishLogout(globalStore, router)
      },
    })
  }
  const corporate = actions.KURUMSAL_LOGOUT
  if (!corporate) {
    signOut()
    return undefined
  }
  corporate.start({
    payload: {},
    onAfterHandle: signOut,
    onErrorHandle: (error) => {
      if (looksOffline(error)) {
        toast.error(OFFLINE_MESSAGE)
        return
      }
      signOut()
    },
  })
  return undefined
}
