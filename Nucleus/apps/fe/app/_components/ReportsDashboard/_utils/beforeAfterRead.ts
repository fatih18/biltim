import { readListResponse } from '@/app/_hooks/UseServerList'
import type { PhotoItem } from '@/app/_utils/photos'
import {
  type Condition,
  type JsonValue,
  LIST_MAX_PAGES,
  LIST_PAGE_SIZE,
  type ListRow,
  NEWEST_FIRST,
  type PageStarter,
} from '@/app/_utils/readAllPages'

/**
 * The "Önce / Sonra" card's findings. The list API cannot ask for "has both
 * photos", so pages are read, newest first, until enough rows qualify or the
 * list ends: reading one page left the card empty while its Excel had rows.
 */

export type PhotoFinding = {
  id: string
  findingNo: string
  location: string
  findingType: string
  before: PhotoItem
  after: PhotoItem
}

const text = (v: JsonValue) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '')

/** The first photo of one side: from the list column or, on older rows, the single-photo columns. */
export function firstPhoto(row: ListRow, side: 'before' | 'after'): PhotoItem | null {
  const list = row[`photo_${side}_files`]
  for (const item of Array.isArray(list) ? list : []) {
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      const photo = { file_id: text(item.file_id), url: text(item.url) }
      if (photo.file_id || photo.url) return photo
    }
  }
  const single = { file_id: text(row[`photo_${side}_file_id`]), url: text(row[`photo_${side}_url`]) }
  return single.file_id || single.url ? single : null
}

export function toPhotoFinding(row: ListRow): PhotoFinding | null {
  const before = firstPhoto(row, 'before')
  const after = firstPhoto(row, 'after')
  if (!before || !after) return null
  return {
    id: text(row.id),
    findingNo: text(row.finding_no),
    location: text(row.location_name),
    findingType: text(row.finding_type),
    before,
    after,
  }
}

export function readPhotoFindings(read: {
  start: PageStarter
  filters: readonly Condition[]
  want: number
  /** False once a newer request has taken over: no further page is asked for. */
  isCurrent: () => boolean
  onDone: (findings: PhotoFinding[]) => void
  onError: () => void
}): void {
  const found: PhotoFinding[] = []
  const readPage = (page: number) => {
    read.start({
      payload: { filters: read.filters, sort: NEWEST_FIRST, page, limit: LIST_PAGE_SIZE },
      onAfterHandle: (response) => {
        if (!read.isCurrent()) return
        const { items, hasNext } = readListResponse<ListRow>(response)
        for (const row of items) {
          const finding = toPhotoFinding(row)
          if (finding) found.push(finding)
        }
        const ended = items.length === 0 || (!hasNext && items.length < LIST_PAGE_SIZE)
        if (ended || found.length >= read.want || page >= LIST_MAX_PAGES) read.onDone(found.slice(0, read.want))
        else readPage(page + 1)
      },
      onErrorHandle: () => {
        if (read.isCurrent()) read.onError()
      },
    })
  }
  readPage(1)
}
