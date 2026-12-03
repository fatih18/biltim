/*
 * Address checks shared by the corporate SSO fields and the test result: what
 * is not an address at all, and what is plain http outside this machine (the
 * Client Secret and the sign-in tokens would travel unencrypted).
 */

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

function parsed(value: string): URL | null {
  const trimmed = value.trim();
  if (!URL.canParse(trimmed)) return null;
  const url = new URL(trimmed);
  return url.protocol === "https:" || url.protocol === "http:" ? url : null;
}

/** The typed IdP address: null when fine, "invalid" when it is not an http(s) address. */
export function issuerProblem(value: string): "invalid" | null {
  return parsed(value) ? null : "invalid";
}

/** An optional endpoint address: empty is fine, anything typed must be an http(s) address. */
export function urlProblem(value: string): "invalid" | null {
  if (!value.trim()) return null;
  return parsed(value) ? null : "invalid";
}

/** True for http on any host but this machine. */
export function insecureAddress(value: string): boolean {
  const url = parsed(value);
  return url !== null && url.protocol === "http:" && !LOOPBACK.has(url.hostname);
}

/** The fields whose typed value gets the plain-http check while typing. */
export const LOCAL_INSECURE_KEYS = ["issuer", "tokenUrl", "jwksUrl", "logoutUrl"] as const;

const SERVER_NAMES: Record<string, string> = {
  issuer: "issuer",
  authorization: "authorizationUrl",
  authorizationUrl: "authorizationUrl",
  token: "tokenUrl",
  tokenUrl: "tokenUrl",
  jwks: "jwksUrl",
  jwksUrl: "jwksUrl",
  logout: "logoutUrl",
  logoutUrl: "logoutUrl",
};

/** The field key behind a name in the server's `insecure` lists (settings and test use different spellings). */
export function insecureFieldKey(name: string): string | null {
  return SERVER_NAMES[name] ?? null;
}

export function insecureKeys(names: readonly string[]): string[] {
  return names.map(insecureFieldKey).filter((key): key is string => key !== null);
}

export const INSECURE_TEXT =
  "Bu adres düz http ve bu bilgisayarın dışına gidiyor. Client Secret ve giriş jetonları şifresiz taşınır, ağdaki herkes okuyabilir. IdP ekibinden https adresi isteyin ve buraya onu yazın.";
