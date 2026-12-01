import type { Json } from "./ssoSlots";

/*
 * `POST /secrets/test { target: "oauth", provider: "microsoft" }`: nucleus asks
 * Microsoft's token endpoint, server to server, whether the tenant, client ID
 * and secret are accepted. The HTTP answer is 200 either way; whether
 * Microsoft accepted them is `data.result.ok` in the body. The screen's
 * translation layer (UseNucleusApi) unwraps a body carrying both `success` and
 * `data`, so the action state usually holds `{ result }` itself: both are read.
 */

export type SsoTestView = {
  ok: boolean;
  /** Microsoft's own wording (AADSTS codes included), shown verbatim as the technical detail. */
  detail: string;
};

type JsonObject = { [key: string]: Json };

function isObject(value: Json | null | undefined): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function readSsoTest(body: Json | null | undefined): SsoTestView | null {
  if (!isObject(body)) return null;
  const data = body.data;
  const result = isObject(body.result) ? body.result : isObject(data) ? data.result : undefined;
  const ok = isObject(result) && typeof result.ok === "boolean" ? result.ok : body.isSuccess;
  if (typeof ok !== "boolean") return null;
  const message = isObject(result) && typeof result.message === "string" ? result.message : body.message;
  return { ok, detail: typeof message === "string" ? message.trim() : "" };
}

export const TEST_TEXT = {
  ok: "Microsoft bu Tenant ID, Client ID ve Client Secret'ı kabul etti.",
  failed:
    "Microsoft bilgileri kabul etmedi. Tenant ID, Client ID ve Client Secret'ın (Value sütunu) Entra'daki ile aynı olduğunu ve secret'ın süresinin dolmadığını kontrol edin.",
  unreachable:
    "Sunucu Microsoft'a ulaşamadı ya da cevap okunamadı. Sunucunun login.microsoftonline.com ve graph.microsoft.com adreslerine (443) çıkışı açık olmalı; bunu müşteri bilgi işlemi açar.",
};
