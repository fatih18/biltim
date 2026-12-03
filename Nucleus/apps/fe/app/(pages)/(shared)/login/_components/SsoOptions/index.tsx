"use client";

import { useEffect, useEffectEvent } from "react";
import { Skeleton } from "@/app/_components/Global/Skeleton";
import { useGenericApiActions } from "@/app/_hooks/UseNucleusApi";
import { readSsoStatus } from "../../_utils/ssoStatus";
import { KurumsalSignIn } from "../KurumsalSignIn";
import { MicrosoftSignIn } from "../MicrosoftSignIn";

/*
 * The sign-in options under the password form. `GET /biltim/sso` is read once
 * here; the "veya" divider is drawn once and under it the buttons that are
 * ready, corporate first. While the answer is on its way the place is held by a
 * skeleton; when neither provider is set up nothing is drawn.
 */
export function SsoOptions() {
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
  const status = readSsoStatus(state?.data);
  if (!status.kurumsal && !status.microsoft) return null;

  return (
    <div className="mt-6 flex flex-col gap-6">
      <div className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">
        <span className="h-px flex-1 bg-slate-300 dark:bg-slate-700" />
        veya
        <span className="h-px flex-1 bg-slate-300 dark:bg-slate-700" />
      </div>
      <div className="flex flex-col gap-3">
        {status.kurumsal ? <KurumsalSignIn /> : null}
        {status.microsoft ? <MicrosoftSignIn /> : null}
      </div>
    </div>
  );
}
