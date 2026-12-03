export const KURUMSAL_PROFILE_IDS = ['test', 'preprod', 'prod'] as const

export type KurumsalProfileId = (typeof KURUMSAL_PROFILE_IDS)[number]

export type IntegrationsStoreProps = {
  /** Bumped after a save, a delete or a switch; the slots and the mail status are read again whenever it changes. */
  reloads: number
  /** The environment tab being edited; null until one is picked, then the screen shows the server's activeProfile. */
  kurumsalProfile: KurumsalProfileId | null
}

export type IntegrationsStoreMethods = {
  requestReload: () => undefined
  setKurumsalProfile: (profile: KurumsalProfileId) => undefined
}
