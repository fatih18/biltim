import { describe, expect, it } from 'bun:test'
import type { Row } from '../db'
import type { QueryParam } from './caller'
import { findingCreatePhotoRefusal, QUESTION_DEMANDS_PHOTO_SQL } from './findingPhotoRequired'
import { PHOTO_REFUSAL_MARKER } from './photoRequired'

/** A read that knows which questions demand a photo, and records what it was asked. */
function readFor(demanding: readonly string[]) {
  const asked: QueryParam[][] = []
  const read = async (text: string, params: QueryParam[]): Promise<Row[]> => {
    expect(text).toBe(QUESTION_DEMANDS_PHOTO_SQL)
    asked.push(params)
    return demanding.includes(String(params[0])) ? [{ demands: 1 }] : []
  }
  return { read, asked }
}

describe('R72 at the finding itself (Notlar 30.11, satır 72)', () => {
  it('refuses a photoless finding on a question that demands a photo, with the marker the queue reads', async () => {
    const { read } = readFor(['S1-1'])
    const message = await findingCreatePhotoRefusal(read, { question_id: 'S1-1', description: 'x' })
    expect(message).toContain(PHOTO_REFUSAL_MARKER)
    expect(message).toContain('(S1-1)')
  })

  it('lets it through with a photo in any of the three columns', async () => {
    const { read, asked } = readFor(['S1-1'])
    expect(await findingCreatePhotoRefusal(read, { question_id: 'S1-1', photo_before_file_id: 'f1' })).toBeUndefined()
    expect(await findingCreatePhotoRefusal(read, { question_id: 'S1-1', photo_before_url: '/cdn/f1' })).toBeUndefined()
    expect(
      await findingCreatePhotoRefusal(read, { question_id: 'S1-1', photo_before_files: [{ file_id: 'f1', url: '/cdn/f1' }] })
    ).toBeUndefined()
    expect(asked).toEqual([])
  })

  it('an empty photo entry is not a photo', async () => {
    const { read } = readFor(['S1-1'])
    expect(await findingCreatePhotoRefusal(read, { question_id: 'S1-1', photo_before_files: [{ file_id: null }] })).toBeDefined()
  })

  it('a question that does not demand one, and a finding of no question, are never refused', async () => {
    const { read, asked } = readFor(['S1-1'])
    expect(await findingCreatePhotoRefusal(read, { question_id: 'S2-3' })).toBeUndefined()
    expect(await findingCreatePhotoRefusal(read, { question_id: '  ' })).toBeUndefined()
    expect(await findingCreatePhotoRefusal(read, {})).toBeUndefined()
    expect(asked).toEqual([['S2-3']])
  })
})

describe('an inactive duplicate question row', () => {
  it('does not demand a photo: the lookup only counts active question rows', () => {
    expect(QUESTION_DEMANDS_PHOTO_SQL).toContain('coalesce(is_active, true)')
    expect(QUESTION_DEMANDS_PHOTO_SQL).toContain('require_photo is true')
  })
})
