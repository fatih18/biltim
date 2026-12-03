"use client";

import { type FormEvent, useId, useState } from "react";
import { toast } from "sonner";
import { useGenericApiActions } from "@/app/_hooks/UseNucleusApi";
import { serverMessageOf } from "@/app/_utils/planReview";
import { useIntegrationsStore } from "../../_store/integrationsStore";
import { KURUMSAL_FIELD_TEXT, KURUMSAL_DELETE_TEXT, type TextKey } from "../../_utils/kurumsalFieldText";
import { type KurumsalProfileView, fieldOf } from "../../_utils/kurumsalSettings";
import { CHIP, DANGER, FIELD_INPUT, HINT, NOTE_TONE, TEXTAREA } from "../../_utils/kurumsalStyle";
import { PRIMARY } from "../../_utils/ssoHandoffText";

type Props = {
  profile: KurumsalProfileView;
  fieldKey: TextKey;
  multiline?: boolean;
  /** The sentence for what is wrong with the typed text, or null; a wrong text cannot be saved. */
  validate?: (draft: string) => string | null;
  /** Buttons that put a ready value in the box. */
  presets?: string[];
  /** The value in use when nothing is stored. */
  effective?: string;
};

/*
 * One plain value of the corporate sign-in (a claim name, a domain, the
 * required claims) with its own check before saving. Written through
 * KURUMSAL_CHOICE / KURUMSAL_CLEAR; the stored value shown always comes from
 * the server's answer.
 */
export function KurumsalValueBox({ profile, fieldKey, multiline = false, validate, presets, effective }: Props) {
  const actions = useGenericApiActions();
  const store = useIntegrationsStore();
  const [draft, setDraft] = useState("");
  const inputId = useId();
  const text = KURUMSAL_FIELD_TEXT[fieldKey];
  const field = fieldOf(profile, fieldKey);
  const problem = validate ? validate(draft) : null;
  const saving = actions.KURUMSAL_CHOICE?.state?.isPending === true;
  const clearing = actions.KURUMSAL_CLEAR?.state?.isPending === true;

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = draft.trim();
    if (!value || problem || saving) return;
    actions.KURUMSAL_CHOICE?.start({
      payload: { scope: profile.scope, key: fieldKey, value, kind: "text" },
      onAfterHandle: () => {
        setDraft("");
        toast.success(`${text.label} kaydedildi.`);
        store.requestReload();
      },
      onErrorHandle: (error) => toast.error(serverMessageOf(error) ?? `${text.label} kaydedilemedi. Sayfayı yenileyip tekrar deneyin.`),
    });
  };

  const clear = () => {
    actions.KURUMSAL_CLEAR?.start({
      payload: { scope: profile.scope, key: fieldKey },
      onAfterHandle: () => {
        toast.success(`${text.label} silindi. ${KURUMSAL_DELETE_TEXT[fieldKey]}`);
        store.requestReload();
      },
      onErrorHandle: (error) => toast.error(serverMessageOf(error) ?? `${text.label} silinemedi.`),
    });
  };

  return (
    <li className="flex flex-col gap-3 border-t border-slate-200 py-4 first:border-t-0 first:pt-0 last:pb-0 dark:border-slate-800">
      <label htmlFor={inputId} className="text-sm font-semibold text-slate-900 dark:text-slate-100">
        {text.label}
      </label>
      <p className={HINT}>{text.hint}</p>
      {field.set ? (
        <p className="min-w-0 whitespace-pre-wrap break-all text-xs text-slate-700 dark:text-slate-300">
          <span className="font-medium">Şu anki değer: </span>
          <span className="font-mono">{field.value}</span>
        </p>
      ) : effective ? (
        <p className="min-w-0 break-all text-xs text-slate-600 dark:text-slate-400">
          <span className="font-medium">Şu an kullanılan: </span>
          <span className="font-mono">{effective}</span>
        </p>
      ) : null}
      {presets ? (
        <div className="flex flex-wrap gap-2" role="group" aria-label={`${text.label} için hazır değerler`}>
          {presets.map((preset) => (
            <button key={preset} type="button" onClick={() => setDraft(preset)} className={CHIP}>
              {preset}
            </button>
          ))}
        </div>
      ) : null}
      <form onSubmit={save} className="flex flex-col gap-2 sm:flex-row sm:items-start">
        {multiline ? (
          <textarea
            id={inputId}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={text.placeholder}
            rows={3}
            spellCheck={false}
            aria-invalid={problem !== null}
            className={`${TEXTAREA} sm:flex-1`}
          />
        ) : (
          <input
            id={inputId}
            type="text"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={text.placeholder}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={problem !== null}
            className={`${FIELD_INPUT} sm:flex-1`}
          />
        )}
        <div className="flex gap-2">
          <button type="submit" disabled={!draft.trim() || problem !== null || saving} className={`${PRIMARY} flex-1 sm:flex-none`}>
            {saving ? "Kaydediliyor..." : "Kaydet"}
          </button>
          {field.set ? (
            <button type="button" onClick={clear} disabled={clearing} className={`${DANGER} flex-1 sm:flex-none`}>
              Sil
            </button>
          ) : null}
        </div>
      </form>
      {problem ? (
        <p role="status" className={`rounded-md border px-3 py-2 text-xs leading-relaxed ${NOTE_TONE.problem}`}>
          {problem}
        </p>
      ) : null}
    </li>
  );
}
