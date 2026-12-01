import { type Json, isJsonObject as isObject } from "./secretSlots";

/*
 * `POST /secrets/test`: nucleus asks the real provider, server to server.
 * For the Microsoft sign-in (`{ target: "oauth", provider: "microsoft" }`) it
 * asks the token endpoint whether the tenant, client ID and secret are
 * accepted; for mail (`{ target: "email", recipient }`) it sends a real test
 * message through the provider that is switched on. The HTTP answer is 200
 * either way; the verdict is `data.result.ok` in the body. The screen's
 * translation layer (UseNucleusApi) unwraps a body carrying both `success` and
 * `data`, so the action state usually holds `{ result }` itself: both are read.
 */

export type TestResultView = {
  ok: boolean;
  /** The provider's own wording (AADSTS or SMTP codes included), shown verbatim as the technical detail. */
  detail: string;
};

export function readTestResult(body: Json | null | undefined): TestResultView | null {
  if (!isObject(body)) return null;
  const data = body.data;
  const result = isObject(body.result) ? body.result : isObject(data) ? data.result : undefined;
  const ok = isObject(result) && typeof result.ok === "boolean" ? result.ok : body.isSuccess;
  if (typeof ok !== "boolean") return null;
  const message = isObject(result) && typeof result.message === "string" ? result.message : body.message;
  return { ok, detail: typeof message === "string" ? message.trim() : "" };
}
