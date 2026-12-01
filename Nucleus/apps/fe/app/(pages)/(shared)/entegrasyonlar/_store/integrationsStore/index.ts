'use client'

import { createStore } from 'h-state'
import type { MethodCreators } from 'h-state/dist/types'
import type { IntegrationsStoreMethods, IntegrationsStoreProps } from './types'

/*
 * The one thing the fields, the switches and the loader share: "the stored
 * values changed, read them again". The slots and the mail status stay in their
 * actions' state (shared by every component that asks), the single source of
 * truth; nothing here copies them.
 */

const initialStore: IntegrationsStoreProps = { reloads: 0 }

const storeMethodCreators: MethodCreators<IntegrationsStoreProps, IntegrationsStoreMethods> = {
  requestReload: (store: IntegrationsStoreProps) => () => {
    store.reloads += 1
    return undefined
  },
}

const { useStore } = createStore<IntegrationsStoreProps, IntegrationsStoreMethods>(initialStore, storeMethodCreators)

export { useStore as useIntegrationsStore }
