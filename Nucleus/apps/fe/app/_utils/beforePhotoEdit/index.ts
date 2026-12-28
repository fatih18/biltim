import { type PhotoItem, resolvePhotoUrl } from '../photos'

/*
 * Changing the "Öncesi" photos of a saved finding (Notlar 15.12, satır 30:
 * "öncesi fotoğraf bulgular ekranında da değişmiyor"). The Bulgular screen and
 * the correction screen's finding dialog share these rules.
 */

/** What a finding write carries for its "before" side: the list, and the two single-photo columns that follow its first photo. */
export type BeforePhotoPatch = {
  photo_before_files: Array<{ file_id: string | null; url: string | null }>
  photo_before_file_id: string | null
  photo_before_url: string | null
}

export function beforePhotoPatch(photos: readonly PhotoItem[]): BeforePhotoPatch {
  const files = photos.map((p) => ({ file_id: p.file_id ?? null, url: p.url ?? null }))
  const first = files[0]
  return {
    photo_before_files: files,
    photo_before_file_id: first?.file_id ?? null,
    photo_before_url: first ? resolvePhotoUrl(first) : null,
  }
}

/** Whether the draft differs from what is stored: a photo was taken out or a new file waits. */
export function beforePhotosChanged(stored: readonly PhotoItem[], kept: readonly PhotoItem[], added: readonly File[]): boolean {
  return added.length > 0 || kept.length !== stored.length
}

/**
 * The stored photo of every file, in order, sending only the files `done` does
 * not know yet. `done` keeps what arrived even when a later file fails.
 */
export async function uploadOnce(
  files: readonly File[],
  done: Map<File, PhotoItem>,
  send: (file: File) => Promise<PhotoItem>
): Promise<PhotoItem[]> {
  const photos: PhotoItem[] = []
  for (const file of files) {
    const photo = done.get(file) ?? (await send(file))
    done.set(file, photo)
    photos.push(photo)
  }
  return photos
}

/** What a refused photo save is told: the server's own reasons when it gave any. */
export function beforePhotoFailure(reasons: readonly string[]): string {
  return reasons.length > 0 ? reasons.join(' ') : 'Öncesi fotoğraflar kaydedilemedi. Bağlantınızı kontrol edip tekrar deneyin.'
}
