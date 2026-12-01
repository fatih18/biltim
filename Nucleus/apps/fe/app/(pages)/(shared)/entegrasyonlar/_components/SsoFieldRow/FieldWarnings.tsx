import { type SsoKey, looksLikeGuid, redirectUriProblem } from "../../_utils/ssoSlots";
import { GUID_WARNING, REDIRECT_PROBLEM_TEXT } from "../../_utils/ssoText";

/*
 * What Microsoft would refuse, said before saving rather than after a failed
 * sign-in. For the redirect URI the value already in use is checked too: an
 * http address is the most likely reason sign-in does not work on this site.
 */
function warningFor(key: SsoKey, draft: string, current: string): string | null {
  if (key === "tenantId" || key === "clientId") {
    return draft.trim() && !looksLikeGuid(draft) ? GUID_WARNING : null;
  }
  if (key !== "redirectUri") return null;
  const value = draft.trim() || current.trim();
  if (!value) return null;
  const problem = redirectUriProblem(value);
  return problem ? REDIRECT_PROBLEM_TEXT[problem] : null;
}

export function FieldWarnings({ fieldKey, draft, current }: { fieldKey: SsoKey; draft: string; current: string }) {
  const warning = warningFor(fieldKey, draft, current);
  if (!warning) return null;
  return (
    <p
      role="status"
      className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200"
    >
      {warning}
    </p>
  );
}
