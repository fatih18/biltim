"use client";

import { insecureKeys } from "../../_utils/kurumsalAddress";
import { KURUMSAL_DELETE_TEXT, KURUMSAL_FIELD_TEXT, type TextKey } from "../../_utils/kurumsalFieldText";
import { type KurumsalProfileView, fieldOf, slotOf } from "../../_utils/kurumsalSettings";
import { SecretField } from "../SecretField";
import { KurumsalWarnings } from "./KurumsalWarnings";

type Props = {
  profile: KurumsalProfileView;
  fieldKey: TextKey;
  /** A ready value one press can put in the box (this site's callback address). */
  suggestion?: string;
  /** The value in use when nothing is stored (a default of the server). */
  effective?: string;
};

/* One corporate sign-in value: the shared SecretField plus this section's warnings. */
export function KurumsalField({ profile, fieldKey, suggestion, effective }: Props) {
  const field = fieldOf(profile, fieldKey);
  return (
    <SecretField
      slot={slotOf(profile, field)}
      text={KURUMSAL_FIELD_TEXT[fieldKey]}
      kind={fieldKey === "clientSecret" ? "password" : "text"}
      deleteMessage={KURUMSAL_DELETE_TEXT[fieldKey]}
      suggestion={suggestion ? { label: "Bu sitenin adresi", value: suggestion } : undefined}
      renderWarnings={(draft) => (
        <>
          {!field.set && effective ? (
            <p className="min-w-0 break-all text-xs text-slate-600 dark:text-slate-400">
              <span className="font-medium">Şu an kullanılan: </span>
              <span className="font-mono">{effective}</span>
            </p>
          ) : null}
          <KurumsalWarnings
            fieldKey={fieldKey}
            draft={draft}
            current={field.secret ? "" : field.value}
            serverInsecure={insecureKeys(profile.insecure).includes(fieldKey)}
          />
        </>
      )}
    />
  );
}
