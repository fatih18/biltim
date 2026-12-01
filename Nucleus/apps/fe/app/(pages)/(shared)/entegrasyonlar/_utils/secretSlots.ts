/*
 * What the Entegrasyonlar screen reads out of `GET /secrets/slots`
 * (nucleus-core-ts, the godmin's encrypted credential store).
 *
 * The action layer hands the body over untyped (lib/api/endpoints.nucleus.ts
 * keeps the success type open on purpose), so it is narrowed here instead of
 * cast. A value never comes back for a credential: a secret slot carries a
 * masked preview, a plain setting (an address, a server name) its value.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

type JsonObject = { [key: string]: Json };

/** db: entered on this screen; env: the server's environment; literal: written in config.json; missing: nowhere. */
export type SlotSource = "db" | "env" | "literal" | "missing";

export type SlotView = {
  scope: string;
  key: string;
  /** A credential (masked) rather than a plain setting. */
  secret: boolean;
  source: SlotSource;
  /** Masked hint of a secret (`••••3f9a`); empty when nothing is set. */
  preview: string;
  /** The live value of a plain setting; empty for secrets. */
  value: string;
  /** How many times the stored value was set; 0 when nothing is stored. */
  version: number;
  /** ISO time of the last change of the stored value. */
  rotatedAt: string;
};

export function isJsonObject(value: Json | null | undefined): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const text = (value: Json | undefined): string => (typeof value === "string" ? value : "");

function sourceOf(value: Json | undefined): SlotSource | null {
  return value === "db" || value === "env" || value === "literal" || value === "missing" ? value : null;
}

/** The `{ slots }` list, whether it arrived as `{ data: { slots } }` or as itself. */
function slotsOf(body: Json | null | undefined): Json[] | null {
  if (!isJsonObject(body)) return null;
  const inner = body.data;
  if (isJsonObject(inner) && Array.isArray(inner.slots)) return inner.slots;
  return Array.isArray(body.slots) ? body.slots : null;
}

function slotView(raw: Json): SlotView | null {
  if (!isJsonObject(raw)) return null;
  const source = sourceOf(raw.source);
  if (typeof raw.scope !== "string" || typeof raw.key !== "string" || !source) return null;
  const version = raw.version;
  return {
    scope: raw.scope,
    key: raw.key,
    secret: raw.secret !== false,
    source,
    preview: text(raw.preview),
    value: text(raw.value),
    version: typeof version === "number" && Number.isFinite(version) ? version : 0,
    rotatedAt: text(raw.rotatedAt),
  };
}

/** Every readable slot, or null when the answer is not a slot list at all. */
export function readSlots(body: Json | null | undefined): SlotView[] | null {
  const slots = slotsOf(body);
  if (!slots) return null;
  return slots.map(slotView).filter((view): view is SlotView => view !== null);
}

export function findSlot(slots: readonly SlotView[], scope: string, key: string): SlotView | undefined {
  return slots.find((slot) => slot.scope === scope && slot.key === key);
}
