"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Modal } from "@/app/_components/Global/Modal";
import { BeforePhotoFields } from "@/app/_components/BeforePhotoFields";
import { readServerReasons } from "@/app/_components/Global/PasswordRules";
import { useBeforePhotoDraft } from "@/app/_hooks/useBeforePhotoDraft";
import { useGenericApiActions } from "@/app/_hooks/UseNucleusApi";
import { findingNumberLabel } from "../../_utils/findingDelete";
import { draftOf, draftProblem, findingEditFailure, findingPatch, withPatch } from "../../_utils/findingEdit";
import type { FiveSFindingLite } from "../../_utils/findingTypes";

type Props = {
  finding: FiveSFindingLite;
  typeOptions: readonly { value: string; label: string }[];
  onClose: () => void;
  onSaved: (finding: FiveSFindingLite) => void;
};

const FIELD =
  "w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/30 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-sky-400 dark:focus:ring-sky-400/30";
const LABEL = "flex flex-col gap-1 text-xs font-semibold text-slate-800 dark:text-slate-200";

/*
 * The "Düzenle" of one finding while an audit is corrected: its type,
 * description, action, due date and "before" photos, saved with one PATCH of what changed.
 */
export function FindingEditModal({ finding, typeOptions, onClose, onSaved }: Props) {
  const actions = useGenericApiActions();
  const [draft, setDraft] = useState(() => draftOf(finding));
  const photos = useBeforePhotoDraft(finding);
  const [saving, setSaving] = useState(false);
  const problem = draftProblem(draft, draftOf(finding));
  const options = typeOptions.some((option) => option.value === draft.findingType)
    ? typeOptions
    : [{ value: draft.findingType, label: draft.findingType || "Seçin" }, ...typeOptions];

  const save = async () => {
    if (problem || saving) return;
    const text = findingPatch(finding, draft);
    if (Object.keys(text).length === 0 && !photos.changed) return onClose();
    setSaving(true);
    const photoPatch = photos.changed
      ? await photos.upload().catch((error: Error) => {
          console.error("BEFORE PHOTO UPLOAD error", error);
          return null;
        })
      : {};
    if (!photoPatch) {
      setSaving(false);
      toast.error("Fotoğraf yüklenemedi, bulgu değiştirilmedi. Lütfen tekrar deneyin.");
      return;
    }
    const patch = { ...text, ...photoPatch };
    actions.PATCH_FIVE_S_FINDING?.start({
      payload: { _id: finding.id, ...patch },
      onAfterHandle: () => {
        setSaving(false);
        toast.success(`${findingNumberLabel(finding)} kaydedildi.`);
        onSaved(withPatch(finding, patch));
      },
      onErrorHandle: (error, code) => {
        setSaving(false);
        // 422 and 400 are the server's own rules (a photo-demanding question keeps one photo); its words say which.
        const reasons = code === 400 || code === 422 ? readServerReasons(error) : [];
        toast.error(reasons.length > 0 ? reasons.join(" ") : findingEditFailure(code ?? 0));
      },
    });
  };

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
        disabled={!!problem || saving}
        className="min-h-11 rounded-lg bg-sky-600 px-4 font-semibold text-white hover:bg-sky-500 disabled:opacity-50 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
      >
        {saving ? "Kaydediliyor..." : "Kaydet"}
      </button>
    </>
  );

  return (
    <Modal isOpen onClose={saving ? () => undefined : onClose} title={`${findingNumberLabel(finding)} düzenle`} description={finding.location_name ?? undefined} footer={footer} contentClassName="max-h-[85vh] overflow-y-auto">
      <div className="flex flex-col gap-3">
        <label className={LABEL}>
          Bulgu tipi
          <select value={draft.findingType} onChange={(e) => setDraft({ ...draft, findingType: e.target.value })} className={`${FIELD} h-11`}>
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className={LABEL}>
          Bulgu açıklaması
          <textarea rows={3} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} className={FIELD} />
        </label>
        <label className={LABEL}>
          Alınacak faaliyet
          <textarea rows={2} value={draft.actionToTake} onChange={(e) => setDraft({ ...draft, actionToTake: e.target.value })} className={FIELD} />
        </label>
        <label className={LABEL}>
          Termin
          <input type="date" value={draft.dueDate} onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })} className={`${FIELD} h-11`} />
        </label>
        <BeforePhotoFields draft={photos} disabled={saving} />
        {problem ? <p className="text-xs text-rose-700 dark:text-rose-300">{problem}</p> : null}
        <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          Yer buradan değişmez. Sonrası fotoğrafları Bulgular ekranından eklenir ya da silinir.
        </p>
      </div>
    </Modal>
  );
}
