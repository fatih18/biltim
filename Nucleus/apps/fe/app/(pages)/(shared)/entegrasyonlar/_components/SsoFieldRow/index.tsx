"use client";

import type { SsoSlotView } from "../../_utils/ssoSlots";
import { FIELD_TEXT } from "../../_utils/ssoText";
import { SecretField } from "../SecretField";
import { FieldWarnings } from "./FieldWarnings";

const DELETE_MESSAGE =
  "Bu ekrandan girilen değer silinir. Sunucuda aynı değer için ortam değişkeni yoksa Microsoft ile giriş kapanır.";

/*
 * One Microsoft value. The redirect URI offers this site's own callback address
 * in one press, and Entra's rules (GUIDs, https) are checked while typing.
 */
export function SsoFieldRow({ slot, suggestion }: { slot: SsoSlotView; suggestion: string }) {
  return (
    <SecretField
      slot={slot}
      text={FIELD_TEXT[slot.key]}
      kind={slot.key === "clientSecret" ? "password" : "text"}
      deleteMessage={DELETE_MESSAGE}
      suggestion={slot.key === "redirectUri" && suggestion ? { label: "Bu sitenin adresi", value: suggestion } : undefined}
      renderWarnings={(draft) => <FieldWarnings fieldKey={slot.key} draft={draft} current={slot.value} />}
    />
  );
}
