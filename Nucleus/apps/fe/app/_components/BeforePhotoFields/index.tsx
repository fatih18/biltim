'use client'

import { Camera } from 'lucide-react'
import type React from 'react'
import { useEffect, useState } from 'react'
import type { BeforePhotoDraft } from '@/app/_hooks/useBeforePhotoDraft'
import { resolvePhotoUrl } from '@/app/_utils/photos'
import { PhotoTile } from './PhotoTile'

type BeforePhotoFieldsProps = { draft: BeforePhotoDraft; disabled: boolean }

/** The waiting files as pictures; the addresses are released when the selection changes or the dialog closes. */
function useLocalPreviews(files: File[]): string[] {
  const [urls, setUrls] = useState<string[]>([])
  useEffect(() => {
    const next = files.map((file) => URL.createObjectURL(file))
    setUrls(next)
    return () => {
      for (const url of next) URL.revokeObjectURL(url)
    }
  }, [files])
  return urls
}

/** "Öncesi" photos of a finding: take one out, add new ones. Shared by the Bulgular screen and the correction dialog. */
export function BeforePhotoFields({ draft, disabled }: BeforePhotoFieldsProps): React.JSX.Element {
  const previews = useLocalPreviews(draft.added)
  const isEmpty = draft.kept.length === 0 && draft.added.length === 0
  return (
    <fieldset className="flex flex-col gap-2" disabled={disabled}>
      <legend className="mb-1 text-xs font-semibold text-slate-800 dark:text-slate-200">Öncesi fotoğraflar</legend>
      {isEmpty ? (
        <p className="text-xs text-slate-600 dark:text-slate-400">Bu bulguda öncesi fotoğraf yok.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-2 xs:grid-cols-3 sm:grid-cols-4">
          {draft.kept.map((photo, index) => (
            <PhotoTile
              key={`${photo.file_id ?? photo.url}-${index}`}
              url={resolvePhotoUrl(photo)}
              name={`Öncesi ${index + 1}`}
              disabled={disabled}
              onRemove={() => draft.removeKept(index)}
            />
          ))}
          {draft.added.map((file, index) => (
            <PhotoTile
              key={`${file.name}-${file.size}-${file.lastModified}`}
              url={previews[index] ?? null}
              name={file.name}
              isNew
              disabled={disabled}
              onRemove={() => draft.removeAdded(index)}
            />
          ))}
        </ul>
      )}
      <label className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 focus-within:ring-2 focus-within:ring-sky-500 hover:bg-slate-100 sm:w-auto sm:self-start dark:border-slate-600 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800">
        <Camera className="h-4 w-4" aria-hidden="true" />
        Fotoğraf ekle
        <input
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          disabled={disabled}
          onChange={(e) => {
            draft.add(e.target.files)
            e.target.value = ''
          }}
        />
      </label>
    </fieldset>
  )
}
