import type { MeResponseData } from 'nucleus-core-ts/client'

type MeProfile = NonNullable<MeResponseData['profile']>
type MeFile = MeResponseData['files'][number]

/**
 * `/auth/me` as the screens receive it, derived from nucleus's own response type.
 *
 * UseNucleusApi (`normalizeMe`) lifts `user` to the top, keeps profile, roles and
 * files beside it, and `withSnakeAliases` adds a snake_case twin to every
 * camelCase field. Only the twins a screen reads are named here.
 */
export type SignedInUser = MeResponseData['user'] & {
  is_god?: boolean | null
  profile: (MeProfile & { first_name?: string; last_name?: string | null }) | null
  roles: MeResponseData['roles']
  files: Array<MeFile & { updated_at?: Date | string }>
  addresses: MeResponseData['addresses']
  phones: MeResponseData['phones']
}

export type StoreProps = {
  user: SignedInUser | undefined
  isLoginChecked: boolean
}

export type StoreMethods = {
  test: () => string
}
