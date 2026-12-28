"use client";

import type { MailProvider } from "@/app/_utils/mailStatus";
import { mailFields, mailProviderDef, missingMailFields, type MailProviderKey } from "../../_utils/mailProviders";
import type { SlotView } from "../../_utils/secretSlots";
import { MailSwitch } from "../MailSwitch";
import { SecretField } from "../SecretField";

const DELETE_MESSAGE =
  "Bu ekrandan girilen değer silinir. Sunucuda aynı değer için ortam değişkeni ya da varsayılan yoksa bu sağlayıcı e-posta gönderemez.";

type MailProviderFormProps = {
  provider: MailProviderKey;
  slots: readonly SlotView[];
  activeProvider: MailProvider | null;
};

/** The chosen provider's account, field by field, and the switch that sends through it. */
export function MailProviderForm({ provider, slots, activeProvider }: MailProviderFormProps) {
  const def = mailProviderDef(provider);
  const fields = mailFields(slots, provider);
  const isLive = activeProvider === provider;

  return (
    <section
      aria-label={`${def.title} bilgileri`}
      className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-6"
    >
      <div className="flex flex-col gap-1">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{def.title} bilgileri</h3>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          {isLive
            ? "Postalar şu an bu hesaptan gidiyor. Bir değişiklik bir sonraki gönderimde geçerli olur."
            : "Bilgileri girip kaydedin, sonra gönderimi bu sağlayıcıyla açın ve bir test e-postası gönderin."}
        </p>
      </div>
      <ul className="flex flex-col">
        {fields.map(({ def: field, slot }) => (
          <SecretField key={field.key} slot={slot} text={field.text} kind={field.kind} problemOf={field.problem} deleteMessage={DELETE_MESSAGE} />
        ))}
      </ul>
      <MailSwitch def={def} activeProvider={activeProvider} missing={missingMailFields(slots, provider)} />
    </section>
  );
}
