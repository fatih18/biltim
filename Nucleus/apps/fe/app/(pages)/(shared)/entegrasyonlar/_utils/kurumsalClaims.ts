/*
 * Claim names and the required-claims box. The national identity number is
 * never wanted: a claim that looks like it is refused where a name is typed.
 */

export const IDENTITY_NUMBER_REFUSAL =
  "Bu uygulama T.C. kimlik numarasını hiçbir zaman okumaz ve saklamaz. Başka bir alan adı yazın; IdP ekibine de bu alanı token'a koymamasını söyleyin.";

const FORBIDDEN = ["turkishcitizenshipnumber", "tckn", "tckimlik", "tcno"];

/** True when the name looks like a national identity number claim. */
export function isIdentityNumberClaim(name: string): boolean {
  const flat = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  return FORBIDDEN.some((word) => flat.includes(word));
}

/** A single claim name (match or name field): the sentence for what is wrong, or null. */
export function claimNameProblem(value: string): string | null {
  const name = value.trim();
  if (!name) return null;
  if (isIdentityNumberClaim(name)) return IDENTITY_NUMBER_REFUSAL;
  if (/\s/.test(name)) return "Alan adında boşluk olamaz. IdP ekibinin verdiği adı harfi harfine yazın.";
  return null;
}

/** A bare domain such as kurum.com.tr: the sentence for what is wrong, or null. */
export function matchDomainProblem(value: string): string | null {
  const domain = value.trim();
  if (!domain) return null;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(domain)) return null;
  return "Alan adını @ ve http olmadan yazın, örneğin kurum.com.tr.";
}

export type RequiredClaim = { name: string; value: string };

/** Non-empty lines as `claim=value` pairs; a line that is not one has an empty name. */
export function parseRequiredClaims(value: string): RequiredClaim[] {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "")
    .map((line) => {
      const at = line.indexOf("=");
      return at < 0 ? { name: "", value: line } : { name: line.slice(0, at).trim(), value: line.slice(at + 1).trim() };
    });
}

/** The required-claims box: the sentence for what is wrong, or null. */
export function requiredClaimsProblem(value: string): string | null {
  const claims = parseRequiredClaims(value);
  for (const claim of claims) {
    if (isIdentityNumberClaim(claim.name) || (claim.name === "" && isIdentityNumberClaim(claim.value))) return IDENTITY_NUMBER_REFUSAL;
    if (!claim.name || !claim.value || /\s/.test(claim.name)) {
      return `"${claim.name ? `${claim.name}=${claim.value}` : claim.value}" satırı okunamadı. Her satıra bir şart yazın: alan=değer, örneğin groups=5s-kullanicilari.`;
    }
  }
  return null;
}

/** Every claim the application reads for a sign-in, in the order the SSO team should see them. */
export function claimsRead(input: { method: "oidc" | "saml"; matchClaim: string; nameClaim: string; requiredClaims: string; requireVerifiedEmail: boolean }): string[] {
  const match = input.matchClaim.trim() || (input.method === "saml" ? "NameID" : "email");
  const list = input.method === "saml" ? [match] : ["sub", match];
  if (input.method === "oidc" && input.requireVerifiedEmail && match === "email") list.push("email_verified");
  if (input.nameClaim.trim()) list.push(input.nameClaim.trim());
  for (const claim of parseRequiredClaims(input.requiredClaims)) if (claim.name) list.push(claim.name);
  return list.filter((name, index) => list.indexOf(name) === index);
}
