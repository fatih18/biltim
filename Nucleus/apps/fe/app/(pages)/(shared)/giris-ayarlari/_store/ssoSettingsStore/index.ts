'use client'

import { createStore } from 'h-state'
import type { MethodCreators } from 'h-state/dist/types'
import type { SsoSettingsStoreMethods, SsoSettingsStoreProps } from './types'

/*
 * The one thing the field rows and the panel share: "the stored values changed,
 * read them again". The slots themselves stay in the panel's action state, the
 * single source of truth; nothing here copies them.
 */

const initialStore: SsoSettingsStoreProps = { reloads: 0 }

const storeMethodCreators: MethodCreators<SsoSettingsStoreProps, SsoSettingsStoreMethods> = {
  requestReload: (store: SsoSettingsStoreProps) => () => {
    store.reloads += 1
    return undefined
  },
}

const { useStore } = createStore<SsoSettingsStoreProps, SsoSettingsStoreMethods>(initialStore, storeMethodCreators)

export { useStore as useSsoSettingsStore }
