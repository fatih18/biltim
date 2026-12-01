"use client";

import { useEffect, useEffectEvent } from "react";
import { Skeleton } from "@/app/_components/Global/Skeleton";
import { useGenericApiActions } from "@/app/_hooks/UseNucleusApi";
import { MicrosoftMark } from "./MicrosoftMark";

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** `GET /biltim/sso` answers `{ microsoft: boolean }` (possibly wrapped once more as `{ data }`). */
function microsoftReady(body: Json | null | undefined): boolean {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return false;
  if (body.microsoft === true) return true;
  const inner = body.data;
  return typeof inner === "object" && inner !== null && !Array.isArray(inner) && inner.microsoft === true;
}

/*
 * "Microsoft ile giriş yap", shown only once the godmin has entered all four
 * Entra values (Entegrasyonlar). It is a plain link: the browser goes to
 * /auth/oauth/microsoft (rewritten to the API), on to Microsoft and back to the
 * callback, which sets the same session cookies as the password sign-in and
 * lands on the home page. While the answer is on its way the button's place is
 * held by a skeleton; when sign-in is not set up nothing is drawn.
 */
export function MicrosoftSignIn() {
  const actions = useGenericApiActions();
  const action = actions.BILTIM_SSO_STATUS;

  const load = useEffectEvent(() => {
    action?.start({ payload: {} });
  });

  useEffect(() => {
    load();
  }, []);

  const state = action?.state;
  if (state?.isPending === true || (!state?.data && !state?.error)) {
    return (
      <div role="status" aria-label="Giriş seçenekleri yükleniyor" className="mt-6">
        <Skeleton className="h-12 w-full rounded-lg" />
      </div>
    );
  }
  if (!microsoftReady(state?.data)) return null;

  return (
    <div className="mt-6 flex flex-col gap-6">
      <div className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">
        <span className="h-px flex-1 bg-slate-300 dark:bg-slate-700" />
        veya
        <span className="h-px flex-1 bg-slate-300 dark:bg-slate-700" />
      </div>
      <a
        href="/auth/oauth/microsoft"
        className="inline-flex h-12 w-full items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-900 transition hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100 dark:hover:bg-slate-900"
      >
        <MicrosoftMark />
        Microsoft ile giriş yap
      </a>
    </div>
  );
}
