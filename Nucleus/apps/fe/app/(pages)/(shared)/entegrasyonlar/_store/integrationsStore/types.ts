export type IntegrationsStoreProps = {
  /** Bumped after a save, a delete or a switch; the slots and the mail status are read again whenever it changes. */
  reloads: number
}

export type IntegrationsStoreMethods = {
  requestReload: () => undefined
}
