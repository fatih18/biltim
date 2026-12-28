"use client";

import { type FormEvent, type ReactNode, useId, useState } from "react";
import { toast } from "sonner";
import { confirmDialog } from "@/app/_components/Global/ConfirmDialog";
import { useGenericApiActions } from "@/app/_hooks/UseNucleusApi";
import { serverMessageOf } from "@/app/_utils/planReview";
import { useIntegrationsStore } from "../../_store/integrationsStore";
import type { SlotView } from "../../_utils/secretSlots";
import { type FieldText, changedText } from "../../_utils/slotText";
import { SourceBadge } from "../SourceBadge";

export type SecretFieldProps = {
  slot: SlotView;
  text: FieldText;
  /** How nucleus stores it (`PUT /secrets/:scope/:key` `kind`): `password` for a password, `text` for the rest. */
  kind: "text" | "password" | "connection_string";
  /** What deleting the value entered here means for this integration. */
  deleteMessage: string;
  /** A ready value one press can put in the box (this site's callback address). */
  suggestion?: { label: string; value: string };
  /** Why the value cannot be saved; while it returns a text, saving is off and the text is shown. */
  problemOf?: (value: string) => string | null;
  /** Checks of the value being typed, shown under the box. */
  renderWarnings?: (draft: string) => ReactNode;
};

/*
 * One stored value: what is set now (masked for a credential), where it comes
 * from, and a box to enter a new one. Saving writes it encrypted through
 * `PUT /secrets/:scope/:key`; nucleus reads it on the next use, no restart. A
 * value entered here can be removed again, which falls back to the server's
 * environment variable or default, if there is one.
 */
export function SecretField({ slot, text, kind, deleteMessage, suggestion, problemOf, renderWarnings }: SecretFieldProps) {
  const actions = useGenericApiActions();
  const store = useIntegrationsStore();
  const [draft, setDraft] = useState("");
  const inputId = useId();
  const saving = actions.SECRET_SET?.state?.isPending === true;
  const deleting = actions.SECRET_DELETE?.state?.isPending === true;
  const current = slot.secret ? slot.preview : slot.value;
  const changed = changedText(slot.rotatedAt, slot.version);
  // What is typed is checked; with an empty box, what is already stored.
  const problem = problemOf?.(draft.trim() || current) ?? null;
  const blocked = draft.trim() !== "" && problem !== null;

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = draft.trim();
    if (!value || saving || blocked) return;
    actions.SECRET_SET?.start({
      payload: { scope: slot.scope, key: slot.key, value, kind },
      onAfterHandle: () => {
        setDraft("");
        toast.success(`${text.label} kaydedildi.`);
        store.requestReload();
      },
      onErrorHandle: (error) => {
        toast.error(serverMessageOf(error) ?? `${text.label} kaydedilemedi. Sayfayı yenileyip tekrar deneyin.`);
      },
    });
  };

  const remove = async () => {
    const confirmed = await confirmDialog({
      title: `${text.label} silinsin mi?`,
      message: deleteMessage,
      confirmLabel: "Sil",
      cancelLabel: "Vazgeç",
      tone: "danger",
    });
    if (!confirmed) return;
    actions.SECRET_DELETE?.start({
      payload: { scope: slot.scope, key: slot.key },
      onAfterHandle: () => {
        toast.success(`${text.label} silindi.`);
        store.requestReload();
      },
      onErrorHandle: (error) => {
        toast.error(serverMessageOf(error) ?? `${text.label} silinemedi.`);
      },
    });
  };

  return (
    <li className="flex flex-col gap-3 border-t border-slate-200 py-4 first:border-t-0 first:pt-0 last:pb-0 dark:border-slate-800">
      <div className="flex flex-col gap-1 xs:flex-row xs:items-center xs:justify-between xs:gap-3">
        <label htmlFor={inputId} className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          {text.label}
        </label>
        <SourceBadge source={slot.source} />
      </div>
      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">{text.hint}</p>
      {current ? (
        <p className="min-w-0 break-all text-xs text-slate-700 dark:text-slate-300">
          <span className="font-medium">Şu anki değer: </span>
          <span className="font-mono">{current}</span>
          {changed ? <span className="block text-slate-500 dark:text-slate-400 sm:ml-2 sm:inline">{changed}</span> : null}
        </p>
      ) : null}
      <form onSubmit={save} className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <input
          id={inputId}
          type={kind === "text" ? "text" : "password"}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={text.placeholder}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={blocked}
          aria-describedby={problem ? `${inputId}-problem` : undefined}
          className="h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/30 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-400 dark:focus:ring-sky-400/30 sm:flex-1"
        />
        <div className="flex flex-wrap gap-2 sm:flex-nowrap">
          {suggestion && draft !== suggestion.value ? (
            <button
              type="button"
              onClick={() => setDraft(suggestion.value)}
              className="h-11 min-w-11 basis-full whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 xs:basis-auto xs:flex-1 sm:flex-none"
            >
              {suggestion.label}
            </button>
          ) : null}
          <button
            type="submit"
            disabled={!draft.trim() || saving || blocked}
            className="h-11 min-w-11 flex-1 rounded-lg bg-sky-700 px-4 text-sm font-semibold text-white hover:bg-sky-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400 sm:flex-none"
          >
            {saving ? "Kaydediliyor..." : "Kaydet"}
          </button>
          {slot.source === "db" ? (
            <button
              type="button"
              onClick={remove}
              disabled={deleting}
              className="h-11 min-w-11 flex-1 rounded-lg border border-rose-300 bg-white px-3 text-sm font-semibold text-rose-700 hover:bg-rose-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-500 disabled:opacity-50 dark:border-rose-900/70 dark:bg-slate-900 dark:text-rose-300 dark:hover:bg-rose-950/40 sm:flex-none"
            >
              Sil
            </button>
          ) : null}
        </div>
      </form>
      {problem ? (
        <p id={`${inputId}-problem`} role="alert" className="text-xs font-medium leading-relaxed text-rose-700 dark:text-rose-300">
          {blocked ? problem : `Kayıtlı değer geçersiz. ${problem}`}
        </p>
      ) : null}
      {renderWarnings ? renderWarnings(draft) : null}
    </li>
  );
}
