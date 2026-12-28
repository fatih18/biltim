import { describe, expect, test } from 'bun:test'
import { beforePhotoFailure, beforePhotoPatch, beforePhotosChanged } from './index'

const A = { file_id: '0b9f3c1e-2a4d-4e6f-8a1b-123456789abc', url: null }
const B = { file_id: null, url: 'https://eski.example/foto.jpg' }

describe('beforePhotoPatch', () => {
  test('the single-photo columns follow the first photo of the list', () => {
    expect(beforePhotoPatch([A, B])).toEqual({
      photo_before_files: [A, B],
      photo_before_file_id: A.file_id,
      photo_before_url: `/cdn/${A.file_id}`,
    })
  })
  test('an old photo that is only an address keeps its address', () => {
    expect(beforePhotoPatch([B])).toEqual({ photo_before_files: [B], photo_before_file_id: null, photo_before_url: B.url })
  })
  test('no photo left clears all three columns', () => {
    expect(beforePhotoPatch([])).toEqual({ photo_before_files: [], photo_before_file_id: null, photo_before_url: null })
  })
})

describe('beforePhotosChanged', () => {
  test('nothing touched is nothing to save', () => {
    expect(beforePhotosChanged([A], [A], [])).toBe(false)
  })
  test('a removed photo or a new file is a change', () => {
    expect(beforePhotosChanged([A, B], [A], [])).toBe(true)
    expect(beforePhotosChanged([A], [A], [new File(['x'], 'x.jpg')])).toBe(true)
  })
})

test('the failure text prefers the reason the server gave', () => {
  expect(beforePhotoFailure(['Neden.'])).toBe('Neden.')
  expect(beforePhotoFailure([])).toContain('kaydedilemedi')
})
