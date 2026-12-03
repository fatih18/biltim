"use client";

import { useSearchParams } from "next/navigation";
import { ssoLoginErrorText } from "../../_utils/ssoLoginError";

/** Why a corporate or Microsoft sign-in came back here (`/login?error=...`); nothing when it did not. */
export function SsoErrorNotice() {
  const message = ssoLoginErrorText(useSearchParams().get("error"));
  if (!message) return null;
  return (
    <p
      role="alert"
      className="mb-6 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm leading-relaxed text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
    >
      {message}
    </p>
  );
}
