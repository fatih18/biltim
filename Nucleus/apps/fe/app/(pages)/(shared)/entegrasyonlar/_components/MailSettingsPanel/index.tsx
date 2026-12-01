"use client";

import { useState } from "react";
import { useGenericApiActions } from "@/app/_hooks/UseNucleusApi";
import { readMailStatus } from "@/app/_utils/mailStatus";
import { MAIL_PROVIDERS, type MailProviderKey, isMailProviderKey } from "../../_utils/mailProviders";
import { MAIL_STATE_UNREADABLE, mailStateText } from "../../_utils/mailText";
import { readSlots } from "../../_utils/secretSlots";
import { MailProviderCard } from "../MailProviderCard";
import { MailProviderForm } from "../MailProviderForm";
import { MailStateBox } from "../MailStateBox";
import { MailTestSend } from "../MailTestSend";
import { MailSettingsSkeleton } from "./MailSettingsSkeleton";

/*
 * Who sends the plan and audit mails (R63, R70). The stored values come from
 * the SECRETS_SLOTS state and which provider is switched on from the
 * BILTIM_MAIL_STATUS state, both kept by SettingsLoader. When the values cannot
 * be read the sign-in panel above says why; this part stays out of the way.
 */
export function MailSettingsPanel() {
  const actions = useGenericApiActions();
  const slotsState = actions.SECRETS_SLOTS?.state;
  const statusState = actions.BILTIM_MAIL_STATUS?.state;
  /** The card the godmin opened; null until they press one, then the switched-on provider's form shows. "none": all closed. */
  const [picked, setPicked] = useState<MailProviderKey | "none" | null>(null);

  const slots = readSlots(slotsState?.data);
  const status = readMailStatus(statusState?.data);
  const statusFailed = statusState?.isPending !== true && statusState?.error != null && !status;

  if (!slots) return slotsState?.error != null && slotsState?.isPending !== true ? null : <MailSettingsSkeleton />;
  if (!status && !statusFailed) return <MailSettingsSkeleton />;

  const active = status?.activeProvider ?? null;
  const open = picked === "none" ? null : (picked ?? (isMailProviderKey(active) ? active : null));
  const toggle = (key: MailProviderKey) => setPicked(open === key ? "none" : key);

  return (
    <div className="flex flex-col gap-4">
      <MailStateBox text={status ? mailStateText(status) : MAIL_STATE_UNREADABLE} />
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {MAIL_PROVIDERS.map((def) => (
          <MailProviderCard key={def.key} def={def} active={active === def.key} expanded={open === def.key} onToggle={() => toggle(def.key)} />
        ))}
      </div>
      {open ? <MailProviderForm provider={open} slots={slots} activeProvider={active} /> : null}
      <section aria-label="Test e-postası" className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Test e-postası</h3>
        <p className="mb-3 mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          {active
            ? "Açık olan sağlayıcıyla gerçek bir e-posta gönderilir; hesabın çalıştığı plan postası beklenmeden görülür."
            : "Önce bir sağlayıcıyla gönderimi açın; test e-postası açık olan sağlayıcıyla gönderilir."}
        </p>
        <MailTestSend disabled={!active} />
      </section>
    </div>
  );
}
