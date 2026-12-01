import { buildFileUrl } from '@/app/_utils/photos'
import type { SignedInUser } from '@store/globalStore/types'

export function profileNameOf(user: SignedInUser | undefined): string {
  const firstName = user?.profile?.first_name ?? ''
  const lastName = user?.profile?.last_name ?? ''
  const fullName = `${firstName} ${lastName}`.trim()
  return fullName.length > 0 ? fullName : 'Kullanıcı'
}

function timestampOf(value: Date | string | undefined): number {
  return typeof value === 'string' ? Date.parse(value) : 0
}

/** The newest profile picture, served through the CDN route. */
export function profilePictureSrc(user: SignedInUser | undefined): string | undefined {
  const pictures = (user?.files ?? []).filter((file) => file.type === 'profile_picture')
  if (pictures.length === 0) return undefined
  const latest = pictures
    .slice()
    .sort((a, b) => timestampOf(b.updated_at) - timestampOf(a.updated_at))[0]
  return latest ? buildFileUrl(latest.id) : undefined
}

export function initialsOf(name: string): string {
  return name
    .split(' ')
    .map((word) => word.charAt(0).toUpperCase())
    .join('')
    .slice(0, 2)
}
