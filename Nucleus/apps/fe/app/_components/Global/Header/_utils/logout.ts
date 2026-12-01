import { forgetSignedInUser, looksOffline } from '@/app/_utils/offlineIdentity'
import type { StoreProps } from '@store/globalStore/types'
import type { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import type { HeaderApiActions } from './apiTypes'

type Router = ReturnType<typeof useRouter>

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
 * Not while offline. The request would not reach the server: the session and
 * the httpOnly cookies would stay, and forgetting the local identity only LOOKED
 * like signing out — whoever opened the tablet once the connection came back was
 * still the previous user. The user stays signed in and is told why. Any other
 * failure (an already closed session) still signs out locally.
 */
export function startLogout(actions: HeaderApiActions, globalStore: StoreProps, router: Router): undefined {
  if (looksOffline()) {
    toast.error(OFFLINE_MESSAGE)
    return undefined
  }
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
  return undefined
}
