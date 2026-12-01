"use client";

import { useStore } from "@store/globalStore";
import { useRouter } from "next/navigation";
import { DemoSignInPage, TR_DEMO_SIGN_IN_LABELS } from "nucleus-core-ts/fe";
import { useState } from "react";
import { useGenericApiActions } from "@/app/_hooks/UseNucleusApi";
import { rememberSignedInUser } from "@/app/_utils/offlineIdentity";
import { envelopedSignInAction } from "./envelopedAction";

/*
 * Signs a @demo.test account in from a `?token=` link (development and screen
 * tests only: the API route exists only where DEMO_SIGN_IN_SECRET is set, never
 * on the live server). The token is read once and dropped from the address bar
 * and the history as soon as the request starts. Afterwards the session is read
 * the same way a password sign-in does (LoginForm), and the person lands home.
 */
export function DemoSignIn({ token }: { token: string | null }) {
  const router = useRouter();
  const actions = useGenericApiActions();
  const store = useStore();
  // The page re-renders without the token once the address is cleaned; the first value is the one that counts.
  const [firstToken] = useState(token);
  const leave = () => router.replace("/login");

  const rawSignIn = actions.DEMO_SIGN_IN;
  if (!rawSignIn) return null;
  const signInAction = envelopedSignInAction(rawSignIn);

  return (
    <DemoSignInPage
      token={firstToken}
      signInAction={signInAction}
      labels={TR_DEMO_SIGN_IN_LABELS}
      onTokenUsed={() => window.history.replaceState(null, "", "/demo-sign-in")}
      onSuccess={() =>
        actions.GET_ME_V2?.start({
          payload: {},
          onAfterHandle: (meData) => {
            if (meData) {
              store.user = meData;
              store.isLoginChecked = true;
              rememberSignedInUser(meData);
            }
            router.replace("/");
          },
          onErrorHandle: leave,
        })
      }
      onBackToLogin={leave}
    />
  );
}
