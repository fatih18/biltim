import { type PhotoItem, resolvePhotoUrl } from '@/app/_utils/photos'

/** What a finding write carries for its "after" side: the list, and the two single-photo columns that follow its last photo. */
export type AfterPhotoPatch = {
  photo_after_files: PhotoItem[]
  photo_after_file_id: string | null
  photo_after_url: string | null
}

/**
 * The columns an "after" photo change writes, and no others. The "before" side
 * can be changed by someone else meanwhile: a write that repeats it from an old
 * screen would put the previous photo back.
 */
export function afterPhotoPatch(photos: readonly PhotoItem[]): AfterPhotoPatch {
  const last = photos.at(-1)
  return {
    photo_after_files: [...photos],
    photo_after_file_id: last?.file_id ?? null,
    photo_after_url: last ? resolvePhotoUrl(last) : null,
  }
}

/** What a refused removal is told: the server's own reasons when it gave any. */
export function afterPhotoRemovalFailure(reasons: readonly string[]): string {
  return reasons.length > 0
    ? `Fotoğraf silinemedi: ${reasons.join(' ')}`
    : 'Fotoğraf silinemedi. Bağlantınızı kontrol edip tekrar deneyin.'
}
