import { describe, expect, test } from 'bun:test'
import { buildFileUrl } from '@/app/_utils/photos'
import { afterPhotoPatch, afterPhotoRemovalFailure } from './afterPhotoPatch'

const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'

describe('afterPhotoPatch', () => {
  test('writes only the "after" columns, following the last photo', () => {
    expect(afterPhotoPatch([{ file_id: A, url: null }, { file_id: B, url: null }])).toEqual({
      photo_after_files: [{ file_id: A, url: null }, { file_id: B, url: null }],
      photo_after_file_id: B,
      photo_after_url: buildFileUrl(B),
    })
  })
  test('an empty side clears all three columns', () => {
    expect(afterPhotoPatch([])).toEqual({ photo_after_files: [], photo_after_file_id: null, photo_after_url: null })
  })
})

test('a refused removal shows the reason of the server', () => {
  expect(afterPhotoRemovalFailure(['Kapalı bulguda fotoğraf kalmalı.'])).toBe('Fotoğraf silinemedi: Kapalı bulguda fotoğraf kalmalı.')
  expect(afterPhotoRemovalFailure([])).toContain('tekrar deneyin')
})
