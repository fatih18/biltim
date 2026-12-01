/*
 * What the Microsoft sign-in settings screen reads out of `GET /secrets/slots`
 * (nucleus-core-ts, the godmin's encrypted credential store).
 *
 * The action layer hands the body over untyped (lib/api/endpoints.nucleus.ts
 * keeps the success type open on purpose), so it is narrowed here instead of
 * cast. Only the four slots of the Microsoft provider are kept; nucleus lists
 * every credential in config.json and the other ones (mail) have their own
 * screen. A value never comes back: a secret slot carries a masked preview,
 * a plain setting (the redirect URI) carries its value.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

type JsonObject = { [key: string]: Json };

/** The scope nucleus stores the Microsoft provider's values under (be-nucleus/src/sso/settings.ts). */
export const SSO_SCOPE = "authentication.oauth.providers.microsoft";

export const SSO_KEYS = ["tenantId", "clientId", "clientSecret", "redirectUri"] as const;

export type SsoKey = (typeof SSO_KEYS)[number];

/** db: entered on this screen; env: the server's environment; literal: written in config.json; missing: nowhere. */
export type SsoSource = "db" | "env" | "literal" | "missing";

export type SsoSlotView = {
  key: SsoKey;
  /** A credential (masked) rather than a plain setting. */
  secret: boolean;
  source: SsoSource;
  /** Masked hint of a secret (`••••3f9a`); empty when nothing is set. */
  preview: string;
  /** The live value of a plain setting; empty for secrets. */
  value: string;
  /** How many times the stored value was set; 0 when nothing is stored. */
  version: number;
  /** ISO time of the last change of the stored value. */
  rotatedAt: string;
};

function isObject(value: Json | null | undefined): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const text = (value: Json | undefined): string => (typeof value === "string" ? value : "");

function keyOf(value: Json | undefined): SsoKey | null {
  return SSO_KEYS.find((key) => key === value) ?? null;
}

function sourceOf(value: Json | undefined): SsoSource | null {
  return value === "db" || value === "env" || value === "literal" || value === "missing" ? value : null;
}

/** The `{ slots }` object, whether it arrived as `{ data: { slots } }` or as itself. */
function slotsOf(body: Json | null | undefined): Json[] | null {
  if (!isObject(body)) return null;
  const inner = body.data;
  if (isObject(inner) && Array.isArray(inner.slots)) return inner.slots;
  return Array.isArray(body.slots) ? body.slots : null;
}

function slotView(raw: Json): SsoSlotView | null {
  if (!isObject(raw) || raw.scope !== SSO_SCOPE) return null;
  const key = keyOf(raw.key);
  const source = sourceOf(raw.source);
  if (!key || !source) return null;
  const version = raw.version;
  return {
    key,
    secret: raw.secret !== false,
    source,
    preview: text(raw.preview),
    value: text(raw.value),
    version: typeof version === "number" && Number.isFinite(version) ? version : 0,
    rotatedAt: text(raw.rotatedAt),
  };
}

/**
 * The four Microsoft slots in screen order, or null when the answer cannot be
 * read or the server does not declare the provider (an older backend).
 */
export function readSsoSlots(body: Json | null | undefined): SsoSlotView[] | null {
  const slots = slotsOf(body);
  if (!slots) return null;
  const views = slots.map(slotView).filter((view): view is SsoSlotView => view !== null);
  const ordered = SSO_KEYS.map((key) => views.find((view) => view.key === key)).filter(
    (view): view is SsoSlotView => view !== undefined,
  );
  return ordered.length === SSO_KEYS.length ? ordered : null;
}

/** The keys that have a value nowhere; empty means sign-in is offered on the login page. */
export function missingSsoKeys(slots: readonly SsoSlotView[]): SsoKey[] {
  return slots.filter((slot) => slot.source === "missing").map((slot) => slot.key);
}

/** The callback address on this site; what Entra's "Redirect URI" must say, character for character. */
export function suggestedRedirectUri(origin: string): string {
  return `${origin.replace(/\/+$/, "")}/auth/oauth/microsoft/callback`;
}

export type RedirectUriProblem = "invalid" | "not_https" | "wrong_path" | null;

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * Why Microsoft would refuse this redirect URI, before anyone saves it.
 * Entra accepts http only for localhost; every other address must be https.
 * The path must be this site's callback, or the code arrives where nobody reads it.
 */
export function redirectUriProblem(value: string): RedirectUriProblem {
  const trimmed = value.trim();
  if (!URL.canParse(trimmed)) return "invalid";
  const url = new URL(trimmed);
  if (url.protocol !== "https:" && !(url.protocol === "http:" && LOOPBACK.has(url.hostname))) return "not_https";
  return url.pathname === "/auth/oauth/microsoft/callback" ? null : "wrong_path";
}

/** GUIDs: the tenant and client IDs Entra shows are always one. */
export function looksLikeGuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.trim());
}
