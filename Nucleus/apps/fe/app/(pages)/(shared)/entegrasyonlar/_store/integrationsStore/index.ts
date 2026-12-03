'use client'

import { createStore } from 'h-state'
import type { MethodCreators } from 'h-state/dist/types'
import type { IntegrationsStoreMethods, IntegrationsStoreProps, KurumsalProfileId } from './types'

/*
 * What the fields, the switches and the loader share: "the stored values
 * changed, read them again", and which corporate SSO environment tab is being
 * edited. The slots, the mail status and the corporate settings stay in their
 * actions' state (shared by every component that asks), the single source of
 * truth; nothing here copies them.
 */

const initialStore: IntegrationsStoreProps = { reloads: 0, kurumsalProfile: null }

const storeMethodCreators: MethodCreators<IntegrationsStoreProps, IntegrationsStoreMethods> = {
  requestReload: (store: IntegrationsStoreProps) => () => {
    store.reloads += 1
    return undefined
  },
  setKurumsalProfile: (store: IntegrationsStoreProps) => (profile: KurumsalProfileId) => {
    store.kurumsalProfile = profile
    return undefined
  },
}

const { useStore } = createStore<IntegrationsStoreProps, IntegrationsStoreMethods>(initialStore, storeMethodCreators)

export { useStore as useIntegrationsStore }
