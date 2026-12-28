'use client'

import { useRef, useState } from 'react'
import { type BeforePhotoPatch, beforePhotoPatch, beforePhotosChanged, uploadOnce } from '@/app/_utils/beforePhotoEdit'
import { type FindingPhotoFields, type PhotoItem, mergeFilesUnique, normalizeBeforePhotos } from '@/app/_utils/photos'
import { useUploadAnswerPhoto } from '../useUploadAnswerPhoto'

export type BeforePhotoDraft = {
  kept: PhotoItem[]
  added: File[]
  changed: boolean
  add: (files: FileList | null) => undefined
  removeKept: (index: number) => undefined
  removeAdded: (index: number) => undefined
  /** Uploads the waiting files and answers the finding columns to write. Rejects when any file fails: nothing is then written. */
  upload: () => Promise<BeforePhotoPatch>
}

/** The "Öncesi" photos of one finding while they are being changed; nothing is stored until the caller writes the patch. */
export function useBeforePhotoDraft(finding: FindingPhotoFields): BeforePhotoDraft {
  const stored = normalizeBeforePhotos(finding)
  const { uploadAnswerPhoto } = useUploadAnswerPhoto()
  const [kept, setKept] = useState(stored)
  const [added, setAdded] = useState<File[]>([])
  // Files that reached storage while the save itself was refused: the next try does not send them again.
  const uploaded = useRef(new Map<File, PhotoItem>())

  function add(files: FileList | null): undefined {
    // Read now: the input is cleared right after, and that empties the live list.
    const incoming = Array.from(files ?? [])
    if (incoming.length > 0) setAdded((prev) => mergeFilesUnique(prev, incoming))
    return undefined
  }

  function removeKept(index: number): undefined {
    setKept((prev) => prev.filter((_, i) => i !== index))
    return undefined
  }

  function removeAdded(index: number): undefined {
    setAdded((prev) => prev.filter((_, i) => i !== index))
    return undefined
  }

  async function upload(): Promise<BeforePhotoPatch> {
    const fresh = await uploadOnce(added, uploaded.current, async (file) => {
      const saved = await uploadAnswerPhoto({ file })
      if (!saved) throw new Error('Fotoğraf yüklenemedi')
      return { file_id: saved.fileId, url: null }
    })
    return beforePhotoPatch([...kept, ...fresh])
  }

  return { kept, added, changed: beforePhotosChanged(stored, kept, added), add, removeKept, removeAdded, upload }
}
