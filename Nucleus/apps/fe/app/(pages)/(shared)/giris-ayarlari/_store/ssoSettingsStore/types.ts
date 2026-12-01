export type SsoSettingsStoreProps = {
  /** Bumped after a save or a delete; the panel re-reads the slots whenever it changes. */
  reloads: number
}

export type SsoSettingsStoreMethods = {
  requestReload: () => undefined
}
