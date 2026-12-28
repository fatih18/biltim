import { type Json, type SlotView, isJsonObject } from "./secretSlots";
import {
  type IdpView,
  KURUMSAL_PROFILE_IDS,
  KURUMSAL_SCOPE,
  type KurumsalEffective,
  type KurumsalFieldView,
  type KurumsalMethod,
  type KurumsalProfileId,
  type KurumsalProfileView,
  type KurumsalView,
  PROFILE_KEYS,
  type ProfileKey,
} from "./kurumsalTypes";

/*
 * Readers for `GET /biltim/kurumsal/settings`. The action layer hands the body
 * over untyped, so it is narrowed here instead of cast; an unreadable body
 * (an older backend without the route) reads as null.
 */

export type { Json } from "./secretSlots";
export * from "./kurumsalTypes";

export const text = (value: Json | undefined): string => (typeof value === "string" ? value : "");

export function stringList(value: Json | undefined): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

/** The payload object: the body itself, or nested under `data` (once or twice). */
export function payloadOf(body: Json | null | undefined, wanted: string): { [key: string]: Json } | null {
  let current: Json | null | undefined = body;
  for (let depth = 0; depth < 3; depth += 1) {
    if (!isJsonObject(current)) return null;
    if (wanted in current) return current;
    current = current.data;
  }
  return null;
}

function fieldView(key: ProfileKey, raw: Json | undefined): KurumsalFieldView {
  const unset: KurumsalFieldView = { key, set: false, secret: key === "clientSecret", value: "", preview: "", version: 0, rotatedAt: "" };
  if (!isJsonObject(raw)) return unset;
  const version = raw.version;
  return {
    key,
    set: raw.set === true,
    secret: typeof raw.secret === "boolean" ? raw.secret : unset.secret,
    value: text(raw.value),
    preview: text(raw.preview),
    version: typeof version === "number" && Number.isFinite(version) ? version : 0,
    rotatedAt: text(raw.rotatedAt),
  };
}

function fieldsOf(list: Json[]): KurumsalFieldView[] {
  return PROFILE_KEYS.map((key) => fieldView(key, list.find((raw) => isJsonObject(raw) && raw.key === key)));
}

function effectiveOf(raw: Json | undefined): KurumsalEffective {
  const data = isJsonObject(raw) ? raw : {};
  const claims = data.requiredClaims;
  return {
    scopes: text(data.scopes),
    logoutUrl: text(data.logoutUrl),
    requireVerifiedEmail: data.requireVerifiedEmail !== false,
    samlEntityId: text(data.samlEntityId),
    userType: data.userType === "external" ? "external" : "internal",
    defaultRole: text(data.defaultRole),
    matchClaim: text(data.matchClaim),
    matchDomain: text(data.matchDomain),
    nameClaim: text(data.nameClaim),
    requiredClaims: Array.isArray(claims) ? stringList(claims).join("\n") : text(claims),
  };
}

function idpOf(raw: Json | undefined): IdpView | null {
  if (!isJsonObject(raw)) return null;
  return { ok: raw.ok === true, code: text(raw.code), entityId: text(raw.entityId), ssoUrl: text(raw.ssoUrl), fingerprints: stringList(raw.fingerprints) };
}

function profileView(id: KurumsalProfileId, raw: Json | undefined): KurumsalProfileView {
  const data = isJsonObject(raw) ? raw : {};
  const saml = isJsonObject(data.saml) ? data.saml : {};
  const method: KurumsalMethod = data.method === "saml" ? "saml" : "oidc";
  return {
    id,
    scope: text(data.scope) || `${KURUMSAL_SCOPE}.${id}`,
    method,
    ready: data.ready === true,
    missing: stringList(data.missing),
    invalid: stringList(data.invalid),
    fields: fieldsOf(Array.isArray(data.fields) ? data.fields : []),
    effective: effectiveOf(data.effective),
    insecure: stringList(data.insecure),
    saml: { spMetadataXml: text(saml.spMetadataXml), idp: idpOf(saml.idp) },
  };
}

function profileIdOf(value: Json | undefined): KurumsalProfileId {
  return KURUMSAL_PROFILE_IDS.find((id) => id === value) ?? "test";
}

/** The corporate sign-in state, or null when unreadable or the server is an older build without this shape. */
export function readKurumsalView(body: Json | null | undefined): KurumsalView | null {
  const data = payloadOf(body, "profiles");
  if (!data || !Array.isArray(data.profiles)) return null;
  const list = data.profiles;
  const paths = isJsonObject(data.paths) ? data.paths : {};
  return {
    enabled: data.enabled === true,
    activeProfile: profileIdOf(data.activeProfile),
    ready: data.ready === true,
    storeAvailable: data.storeAvailable !== false,
    globalScope: text(data.globalScope) || KURUMSAL_SCOPE,
    paths: { callback: text(paths.callback) || "/auth/kurumsal/callback", acs: text(paths.acs) || "/auth/kurumsal/saml/acs" },
    defaultRoles: stringList(data.defaultRoles),
    profiles: KURUMSAL_PROFILE_IDS.map((id) => profileView(id, list.find((raw) => isJsonObject(raw) && raw.id === id))),
  };
}

/** The environment shown: the tab picked on the screen, else the one in use. */
export function profileOf(view: KurumsalView, picked: KurumsalProfileId | null): KurumsalProfileView {
  const wanted = picked ?? view.activeProfile;
  return view.profiles.find((profile) => profile.id === wanted) ?? view.profiles[0] ?? profileView("test", undefined);
}

export function fieldOf(profile: KurumsalProfileView, key: ProfileKey): KurumsalFieldView {
  return profile.fields.find((field) => field.key === key) ?? fieldView(key, undefined);
}

/** The field as a store slot, so the shared SecretField component renders and saves it unchanged. */
export function slotOf(profile: KurumsalProfileView, field: KurumsalFieldView): SlotView {
  return {
    scope: profile.scope,
    key: field.key,
    secret: field.secret,
    source: field.set ? "db" : "missing",
    preview: field.preview,
    value: field.value,
    version: field.version,
    rotatedAt: field.rotatedAt,
  };
}
