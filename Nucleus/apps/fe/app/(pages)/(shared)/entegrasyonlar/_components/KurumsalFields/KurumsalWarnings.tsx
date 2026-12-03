import { INSECURE_TEXT, LOCAL_INSECURE_KEYS, insecureAddress, issuerProblem, urlProblem } from "../../_utils/kurumsalAddress";
import { acsUriProblem, redirectUriProblem } from "../../_utils/kurumsalHandoff";
import { NOTE_TONE, type NoteTone } from "../../_utils/kurumsalStyle";
import type { TextKey } from "../../_utils/kurumsalFieldText";

type Warning = { tone: NoteTone; text: string };

const REDIRECT: Record<"invalid" | "wrong_path" | "http", Warning> = {
  invalid: { tone: "problem", text: "Bu bir adres gibi görünmüyor. https://5s.kurum.com.tr/auth/kurumsal/callback biçiminde yazın." },
  wrong_path: { tone: "problem", text: "Adres /auth/kurumsal/callback ile bitmeli. Uygulama kaydı bölümündeki adresi kaydedin." },
  http: { tone: "warn", text: "IdP yalnız https kabul ediyorsa bu adres reddedilir; IdP ekibine sorun." },
};

const ACS: Record<"invalid" | "wrong_path" | "http", Warning> = {
  invalid: { tone: "problem", text: "Bu bir adres gibi görünmüyor. https://5s.kurum.com.tr/auth/kurumsal/saml/acs biçiminde yazın." },
  wrong_path: { tone: "problem", text: "Adres /auth/kurumsal/saml/acs ile bitmeli. Uygulama kaydı bölümündeki adresi kaydedin." },
  http: { tone: "warn", text: "IdP yalnız https kabul ediyorsa bu adres reddedilir; IdP ekibine sorun." },
};

const INVALID: Warning = { tone: "problem", text: "Bu bir adres gibi görünmüyor. http:// ya da https:// ile başlamalı." };
const INVALID_ISSUER: Warning = { tone: "problem", text: "Bu bir adres gibi görünmüyor. https://sso.kurum.com.tr/idp biçiminde yazın." };

function warningFor(key: TextKey, value: string, serverInsecure: boolean): Warning | null {
  if (!value) return serverInsecure ? { tone: "warn", text: INSECURE_TEXT } : null;
  if (key === "issuer" && issuerProblem(value)) return INVALID_ISSUER;
  if (key === "redirectUri") {
    const problem = redirectUriProblem(value);
    return problem ? REDIRECT[problem] : null;
  }
  if (key === "samlAcsUrl") {
    const problem = acsUriProblem(value);
    return problem ? ACS[problem] : null;
  }
  if (key === "authorizationUrl" || key === "tokenUrl" || key === "jwksUrl" || key === "logoutUrl") {
    if (urlProblem(value)) return INVALID;
  }
  const checked = LOCAL_INSECURE_KEYS.some((name) => name === key) && insecureAddress(value);
  return checked || (serverInsecure && insecureAddress(value)) ? { tone: "warn", text: INSECURE_TEXT } : null;
}

type Props = { fieldKey: TextKey; draft: string; current: string; serverInsecure: boolean };

/*
 * What the IdP would refuse, or what sends secrets unencrypted, said while
 * typing rather than after a failed sign-in. The stored value is checked when
 * nothing is typed; the server's own `insecure` list covers values the screen
 * cannot see (a secret, a discovered address).
 */
export function KurumsalWarnings({ fieldKey, draft, current, serverInsecure }: Props) {
  const typed = draft.trim();
  const warning = warningFor(fieldKey, typed || current.trim(), typed ? false : serverInsecure);
  if (!warning) return null;
  return (
    <p role="status" className={`rounded-md border px-3 py-2 text-xs leading-relaxed ${NOTE_TONE[warning.tone]}`}>
      {warning.text}
    </p>
  );
}
