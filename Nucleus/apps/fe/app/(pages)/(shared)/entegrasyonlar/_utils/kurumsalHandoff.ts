import { normalizeAddress } from "./ssoHandoff";

/*
 * What the administrator hands to the customer's SSO team so the registration
 * needs no meeting: the Redirect URL (OIDC) and the ACS URL (SAML) built from
 * the address the users open. A corporate IdP (often Keycloak-based) may accept
 * plain http, so an http address is savable; the verdict only drives a warning.
 * The addresses always keep the origin exactly as typed.
 */

export { addressOfRedirectUri } from "./ssoHandoff";

export const CALLBACK_PATH = "/auth/kurumsal/callback";
export const ACS_PATH = "/auth/kurumsal/saml/acs";
const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

export type KurumsalAddressVerdict = "ok" | "loopback" | "http" | "invalid";

export type KurumsalPlan = {
  verdict: KurumsalAddressVerdict;
  origin: string;
  redirectUri: string;
  acsUri: string;
  savable: boolean;
};

const trimSlashes = (origin: string): string => origin.replace(/\/+$/, "");

export const kurumsalRedirectUri = (origin: string): string => `${trimSlashes(origin)}${CALLBACK_PATH}`;
export const kurumsalAcsUri = (origin: string): string => `${trimSlashes(origin)}${ACS_PATH}`;

export function kurumsalPlan(address: string): KurumsalPlan {
  const origin = normalizeAddress(address);
  if (!origin) return { verdict: "invalid", origin: "", redirectUri: "", acsUri: "", savable: false };
  const url = new URL(origin);
  const verdict: KurumsalAddressVerdict = url.protocol === "https:" ? "ok" : LOOPBACK.has(url.hostname) ? "loopback" : "http";
  return { verdict, origin, redirectUri: kurumsalRedirectUri(origin), acsUri: kurumsalAcsUri(origin), savable: true };
}

export type AddressProblem = "invalid" | "wrong_path" | "http" | null;

function problemOf(value: string, path: string): AddressProblem {
  const trimmed = value.trim();
  if (!URL.canParse(trimmed)) return "invalid";
  const url = new URL(trimmed);
  if (url.protocol !== "https:" && url.protocol !== "http:") return "invalid";
  if (url.pathname !== path) return "wrong_path";
  return url.protocol === "http:" ? "http" : null;
}

/** Why the IdP would refuse this Redirect URL; 'http' is only a warning. */
export const redirectUriProblem = (value: string): AddressProblem => problemOf(value, CALLBACK_PATH);

/** Why the IdP would refuse this ACS URL; 'http' is only a warning. */
export const acsUriProblem = (value: string): AddressProblem => problemOf(value, ACS_PATH);
