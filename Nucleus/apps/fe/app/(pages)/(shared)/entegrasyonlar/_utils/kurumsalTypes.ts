import { KURUMSAL_PROFILE_IDS, type KurumsalProfileId } from "../_store/integrationsStore/types";

/*
 * The shapes of the corporate SSO (OIDC / SAML 2.0) settings the screen reads
 * out of `GET /biltim/kurumsal/settings`. Values live in nucleus's secret
 * store: a global scope (enabled, activeProfile) and one scope per environment
 * (`biltim.kurumsalSso.<id>`). A secret never comes back, only a masked
 * preview; the SAML IdP metadata never comes back either, only `set`.
 */

export { KURUMSAL_PROFILE_IDS, type KurumsalProfileId };

export const KURUMSAL_SCOPE = "biltim.kurumsalSso";

export const ENV_LABEL: Record<KurumsalProfileId, string> = { test: "Test", preprod: "Preprod", prod: "Canlı" };

export const PROFILE_KEYS = [
  "method",
  "issuer",
  "clientId",
  "clientSecret",
  "redirectUri",
  "scopes",
  "logoutUrl",
  "requireVerifiedEmail",
  "authorizationUrl",
  "tokenUrl",
  "jwksUrl",
  "samlEntityId",
  "samlAcsUrl",
  "samlIdpMetadata",
  "userType",
  "defaultRole",
  "matchClaim",
  "matchDomain",
  "nameClaim",
  "requiredClaims",
] as const;

export type ProfileKey = (typeof PROFILE_KEYS)[number];

export type KurumsalMethod = "oidc" | "saml";
export type KurumsalUserType = "internal" | "external";

export type KurumsalFieldView = {
  key: ProfileKey;
  set: boolean;
  secret: boolean;
  value: string;
  preview: string;
  version: number;
  rotatedAt: string;
};

export type IdpView = { ok: boolean; code: string; entityId: string; ssoUrl: string; fingerprints: string[] };

export type KurumsalEffective = {
  scopes: string;
  logoutUrl: string;
  requireVerifiedEmail: boolean;
  samlEntityId: string;
  userType: KurumsalUserType;
  defaultRole: string;
  matchClaim: string;
  matchDomain: string;
  nameClaim: string;
  requiredClaims: string;
};

export type KurumsalProfileView = {
  id: KurumsalProfileId;
  scope: string;
  method: KurumsalMethod;
  ready: boolean;
  /** Names the server calls missing: profile keys, or `idpMetadata`-style names of its own. */
  missing: string[];
  /** Addresses that are filled in but cannot be used. */
  invalid: string[];
  fields: KurumsalFieldView[];
  effective: KurumsalEffective;
  /** Which addresses are plain http outside this machine (issuer, authorizationUrl, tokenUrl, jwksUrl, logoutUrl). */
  insecure: string[];
  saml: { spMetadataXml: string; idp: IdpView | null };
};

export type KurumsalView = {
  enabled: boolean;
  activeProfile: KurumsalProfileId;
  ready: boolean;
  storeAvailable: boolean;
  globalScope: string;
  paths: { callback: string; acs: string };
  defaultRoles: string[];
  profiles: KurumsalProfileView[];
};
