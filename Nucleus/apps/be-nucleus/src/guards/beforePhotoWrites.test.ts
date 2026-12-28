import { describe, expect, test } from 'bun:test'
import type { Row } from '../db'
import { BEFORE_PHOTO_ROLE_MESSAGE, beforePhotoRefusal, lastBeforePhotoMessage } from './beforePhotoWrites'
import { type Caller, KEY_USER_ROLE, type Read } from './caller'
import { enforceBusinessRules } from './businessRules'

const FINDING = '0b9f3c1e-2a4d-4e6f-8a1b-123456789abc'
const PHOTO_A = '1b9f3c1e-2a4d-4e6f-8a1b-123456789abc'
const PHOTO_B = '2b9f3c1e-2a4d-4e6f-8a1b-123456789abc'
const CENTRAL: Caller = { userId: 'c', isGod: true, roles: [KEY_USER_ROLE] }
const MANAGER: Caller = { userId: 'm', isGod: false, roles: ['manager'] }

const stored: Row = {
  status: 'open',
  question_id: 'S1-Q1',
  photo_before_files: [{ file_id: PHOTO_A, url: null }],
  photo_before_file_id: PHOTO_A,
  photo_before_url: `/cdn/${PHOTO_A}`,
  photo_after_files: [],
  photo_after_file_id: null,
  photo_after_url: null,
}

const side = (ids: string[]) => ({
  photoBeforeFiles: ids.map((id) => ({ file_id: id, url: null })),
  photoBeforeFileId: ids[0] ?? null,
  photoBeforeUrl: ids[0] ? `/cdn/${ids[0]}` : null,
})

async function patch(caller: Caller, body: object, demandsPhoto: boolean, row: Row = stored) {
  const read: Read = async (text) => {
    if (text.includes('from main.five_s_questions')) return demandsPhoto ? [{ demands: 1 }] : []
    return text.includes('photo_before_files') ? [row] : []
  }
  const request = new Request(`http://x/fiveSFindings/${FINDING}`, {
    method: 'PATCH',
    // Without a credential the rules leave the answer (401) to nucleus.
    headers: { 'content-type': 'application/json', cookie: 'nucleus_session_token=x' },
    body: JSON.stringify(body),
  })
  return enforceBusinessRules({ request, body, caller, read })
}

describe('changing the before photo of a finding', () => {
  test('Merkez Ekip swaps it, also on a photo-demanding question', async () => {
    expect(await patch(CENTRAL, side([PHOTO_B]), true)).toBeUndefined()
  })
  test('Müdür may not swap, add or remove one', async () => {
    for (const ids of [[PHOTO_B], [PHOTO_A, PHOTO_B], []]) {
      const answer = await patch(MANAGER, side(ids), false)
      expect(answer?.status).toBe(403)
      expect(await answer?.text()).toContain(BEFORE_PHOTO_ROLE_MESSAGE)
    }
  })
  test('Müdür may not slip another photo in beside the stored one', async () => {
    const listB = { photoBeforeFiles: [{ file_id: PHOTO_B, url: null }] }
    const onlyUrl: Row = { ...stored, photo_before_files: [], photo_before_file_id: null }
    const onlyList: Row = { ...stored, photo_before_file_id: null, photo_before_url: null }
    expect((await patch(MANAGER, listB, false, onlyUrl))?.status).toBe(403)
    expect((await patch(MANAGER, { photoBeforeUrl: `/cdn/${PHOTO_B}` }, false))?.status).toBe(403)
    expect((await patch(MANAGER, { photoBeforeFileId: PHOTO_B }, false))?.status).toBe(403)
    expect((await patch(MANAGER, { photoBeforeUrl: `/cdn/${PHOTO_B}` }, false, onlyList))?.status).toBe(403)
    // The same photo in its other spelling is no change.
    expect(await patch(MANAGER, { photoBeforeUrl: `/cdn/${PHOTO_A}` }, false, onlyList)).toBeUndefined()
  })
  test('repeating the stored photos beside another change is not a change', async () => {
    expect(await patch(MANAGER, { ...side([PHOTO_A]), photoAfterFiles: [{ file_id: PHOTO_B, url: null }] }, true)).toBeUndefined()
  })
  test('the last photo stays only where the question demands one', async () => {
    const answer = await patch(CENTRAL, side([]), true)
    expect(answer?.status).toBe(422)
    expect(await answer?.text()).toContain(lastBeforePhotoMessage('S1-Q1'))
    expect(await patch(CENTRAL, side([]), false)).toBeUndefined()
  })
  test('a finding of no question may lose its photo', async () => {
    const read: Read = async () => [{ demands: 1 }]
    const row = { ...stored, question_id: null }
    const next = { ...row, photo_before_files: [], photo_before_file_id: null, photo_before_url: null }
    expect(await beforePhotoRefusal(read, { row, next, changed: true, mayEdit: true })).toBeUndefined()
  })
})
