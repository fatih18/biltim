import { describe, expect, it } from 'bun:test'
import type { ListRow, PageStarter } from '@/app/_utils/readAllPages'
import { firstPhoto, type PhotoFinding, readPhotoFindings } from './beforeAfterRead'

const plain = (id: number): ListRow => ({ id: `p${id}` })
const both = (id: number): ListRow => ({
  id: `b${id}`,
  photo_before_files: [{ file_id: 'x' }],
  photo_after_url: '/cdn/y',
})

function run(rows: ListRow[], want: number, isCurrent = () => true) {
  const pages: number[] = []
  let done: PhotoFinding[] | null = null
  const start: PageStarter = ({ payload, onAfterHandle }) => {
    pages.push(payload.page)
    const from = (payload.page - 1) * payload.limit
    const data = rows.slice(from, from + payload.limit)
    onAfterHandle({ data, pagination: { hasNext: from + payload.limit < rows.length } })
  }
  readPhotoFindings({ start, filters: [], want, isCurrent, onDone: (f) => (done = f), onError: () => {} })
  return { pages, done: done as PhotoFinding[] | null }
}

describe('readPhotoFindings', () => {
  const newerWithoutPhotos = Array.from({ length: 230 }, (_, i) => plain(i))

  it('goes past pages with no qualifying finding', () => {
    const { pages, done } = run([...newerWithoutPhotos, both(1), both(2)], 12)
    expect(pages).toEqual([1, 2])
    expect(done?.map((f) => f.id)).toEqual(['b1', 'b2'])
  })

  it('stops as soon as it has enough', () => {
    const { pages, done } = run([...Array.from({ length: 450 }, (_, i) => both(i))], 12)
    expect(pages).toEqual([1])
    expect(done).toHaveLength(12)
  })

  it('asks nothing more once a newer request took over', () => {
    expect(run(newerWithoutPhotos, 12, () => false)).toEqual({ pages: [1], done: null })
  })

  it('needs a file id or a url', () => {
    expect(firstPhoto({ photo_before_files: [{}] }, 'before')).toBeNull()
    expect(firstPhoto({ photo_before_files: [], photo_before_file_id: 'z' }, 'before')?.file_id).toBe('z')
  })
})
