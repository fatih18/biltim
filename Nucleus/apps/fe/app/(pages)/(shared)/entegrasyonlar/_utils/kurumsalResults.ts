import { type Json, payloadOf, stringList, text } from "./kurumsalSettings";

/*
 * What the screen reads out of the two server checks: `POST /biltim/kurumsal/test`
 * (OIDC: the IdP's discovery document and keys; SAML: the stored metadata) and
 * `POST /biltim/kurumsal/saml/idp-metadata` (reads pasted metadata, stores nothing).
 */

export type KurumsalTestView = {
  method: "oidc" | "saml";
  ok: boolean;
  code: string;
  detail: string;
  mode: "discovery" | "manual";
  issuer: string;
  authorizationEndpoint: string;
  tokenEndpoint: string;
  jwksUri: string;
  endSessionEndpoint: string;
  signingKeys: number;
  entityId: string;
  ssoUrl: string;
  fingerprints: string[];
  /** Of issuer, authorization, token, jwks, logout. */
  insecure: string[];
};

export function readKurumsalTest(body: Json | null | undefined): KurumsalTestView | null {
  const data = payloadOf(body, "ok");
  if (!data || typeof data.ok !== "boolean") return null;
  const keys = data.signingKeys;
  return {
    method: data.method === "saml" ? "saml" : "oidc",
    ok: data.ok,
    code: text(data.code),
    detail: text(data.detail).trim(),
    mode: data.mode === "manual" ? "manual" : "discovery",
    issuer: text(data.issuer),
    authorizationEndpoint: text(data.authorizationEndpoint),
    tokenEndpoint: text(data.tokenEndpoint),
    jwksUri: text(data.jwksUri),
    endSessionEndpoint: text(data.endSessionEndpoint),
    signingKeys: typeof keys === "number" && Number.isFinite(keys) ? keys : 0,
    entityId: text(data.entityId),
    ssoUrl: text(data.ssoUrl),
    fingerprints: stringList(data.fingerprints),
    insecure: stringList(data.insecure),
  };
}

export type IdpMetadataCode = "ok" | "saml_xml" | "saml_metadata" | "fetch_failed" | "too_large" | "empty";

export type IdpMetadataResult = {
  ok: boolean;
  code: IdpMetadataCode | "unknown";
  detail: string;
  xml: string;
  entityId: string;
  ssoUrl: string;
  fingerprints: string[];
};

const CODES: readonly IdpMetadataCode[] = ["ok", "saml_xml", "saml_metadata", "fetch_failed", "too_large", "empty"];

export function readIdpMetadata(body: Json | null | undefined): IdpMetadataResult | null {
  const data = payloadOf(body, "ok");
  if (!data || typeof data.ok !== "boolean") return null;
  return {
    ok: data.ok,
    code: CODES.find((code) => code === data.code) ?? "unknown",
    detail: text(data.detail).trim(),
    xml: text(data.xml),
    entityId: text(data.entityId),
    ssoUrl: text(data.ssoUrl),
    fingerprints: stringList(data.fingerprints),
  };
}
