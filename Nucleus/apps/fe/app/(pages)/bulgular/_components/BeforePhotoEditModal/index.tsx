'use client'

import type React from 'react'
import { useState } from 'react'
import { toast } from 'sonner'
import { BeforePhotoFields } from '@/app/_components/BeforePhotoFields'
import { Modal } from '@/app/_components/Global/Modal'
import { readServerReasons } from '@/app/_components/Global/PasswordRules'
import { useBeforePhotoDraft } from '@/app/_hooks/useBeforePhotoDraft'
import { useGenericApiActions } from '@/app/_hooks/UseNucleusApi'
import { type BeforePhotoPatch, beforePhotoFailure } from '@/app/_utils/beforePhotoEdit'
import type { FindingPhotoFields } from '@/app/_utils/photos'

type BeforePhotoEditModalProps = {
  finding: FindingPhotoFields & { id: string; finding_no?: number | null; location_name?: string }
  onClose: () => void
  onSaved: (id: string, patch: BeforePhotoPatch) => void
}

/** "Değiştir" of the Foto (Önce) column: Merkez Ekip swaps, adds or removes a finding's before photos. */
export function BeforePhotoEditModal({ finding, onClose, onSaved }: BeforePhotoEditModalProps): React.JSX.Element {
  const actions = useGenericApiActions()
  const draft = useBeforePhotoDraft(finding)
  const [saving, setSaving] = useState(false)

  async function save(): Promise<undefined> {
    setSaving(true)
    const patch = await draft.upload().catch((error: Error) => {
      console.error('BEFORE PHOTO UPLOAD error', error)
      return null
    })
    if (!patch) {
      setSaving(false)
      toast.error('Fotoğraf yüklenemedi, bulgu değiştirilmedi. Lütfen tekrar deneyin.')
      return undefined
    }
    actions.PATCH_FIVE_S_FINDING?.start({
      payload: { _id: finding.id, ...patch },
      onAfterHandle: () => {
        setSaving(false)
        toast.success(`#${finding.finding_no ?? ''} bulgusunun öncesi fotoğrafları kaydedildi.`)
        onSaved(finding.id, patch)
      },
      onErrorHandle: (error) => {
        setSaving(false)
        toast.error(beforePhotoFailure(readServerReasons(error)))
      },
    })
    return undefined
  }

  const footer = (
    <>
      <button
        type="button"
        onClick={onClose}
        disabled={saving}
        className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        Vazgeç
      </button>
      <button
        type="button"
        onClick={save}
        disabled={!draft.changed || saving}
        className="min-h-11 rounded-lg bg-sky-700 px-4 font-semibold text-white hover:bg-sky-600 disabled:opacity-50 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
      >
        {saving ? 'Kaydediliyor...' : 'Kaydet'}
      </button>
    </>
  )

  return (
    <Modal
      isOpen
      onClose={saving ? () => undefined : onClose}
      title={`#${finding.finding_no ?? ''} öncesi fotoğrafları`}
      description={finding.location_name}
      footer={footer}
      contentClassName="max-h-[85vh] overflow-y-auto"
    >
      <BeforePhotoFields draft={draft} disabled={saving} />
    </Modal>
  )
}
