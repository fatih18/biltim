/*
 * The Microsoft sign-in part of `GET /secrets/slots` (see secretSlots.ts): the
 * four slots of the Entra provider, in screen order. Mail has its own module
 * (mailProviders.ts).
 */

import { type Json, type SlotSource, type SlotView, readSlots } from "./secretSlots";

export type { Json } from "./secretSlots";

/** The scope nucleus stores the Microsoft provider's values under (be-nucleus/src/sso/settings.ts). */
export const SSO_SCOPE = "authentication.oauth.providers.microsoft";

export const SSO_KEYS = ["tenantId", "clientId", "clientSecret", "redirectUri"] as const;

export type SsoKey = (typeof SSO_KEYS)[number];

export type SsoSource = SlotSource;

export type SsoSlotView = SlotView & { key: SsoKey };

function keyOf(value: string): SsoKey | null {
  return SSO_KEYS.find((key) => key === value) ?? null;
}

function ssoSlot(slot: SlotView): SsoSlotView | null {
  const key = slot.scope === SSO_SCOPE ? keyOf(slot.key) : null;
  return key ? { ...slot, key } : null;
}

/**
 * The four Microsoft slots in screen order, or null when the answer cannot be
 * read or the server does not declare the provider (an older backend).
 */
export function readSsoSlots(body: Json | null | undefined): SsoSlotView[] | null {
  const slots = readSlots(body);
  if (!slots) return null;
  const views = slots.map(ssoSlot).filter((view): view is SsoSlotView => view !== null);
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
