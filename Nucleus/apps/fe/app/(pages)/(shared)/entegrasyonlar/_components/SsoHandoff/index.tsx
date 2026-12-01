"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { useGenericApiActions } from "@/app/_hooks/UseNucleusApi";
import { addressOfRedirectUri, handoffPlan } from "../../_utils/ssoHandoff";
import { readSsoSlots } from "../../_utils/ssoSlots";
import { AddressStep } from "./AddressStep";
import { MessageStep } from "./MessageStep";
import { RedirectStep } from "./RedirectStep";

/*
 * "Uygulama kaydı": everything the customer's identity team needs to register
 * the app in Entra, built from the address the users open, so nobody has to
 * meet or type a callback address by hand. The address starts as the one the
 * stored redirect URI belongs to, else the one this browser shows (through
 * the jump server that is the customer's own address), and can be changed to
 * the https name the site will get.
 */
export function SsoHandoff() {
  const actions = useGenericApiActions();
  const [browserOrigin, setBrowserOrigin] = useState("");
  const [typed, setTyped] = useState<string | null>(null);

  const readOrigin = useEffectEvent(() => setBrowserOrigin(window.location.origin));

  useEffect(() => {
    readOrigin();
  }, []);

  const slots = readSsoSlots(actions.SECRETS_SLOTS?.state?.data);
  if (!slots || !browserOrigin) return null;

  const stored = slots.find((slot) => slot.key === "redirectUri")?.value.trim() ?? "";
  const address = typed ?? (addressOfRedirectUri(stored) || browserOrigin);
  const plan = handoffPlan(address);

  return (
    <section
      aria-labelledby="sso-handoff-heading"
      className="flex flex-col gap-5 rounded-xl border border-sky-200 bg-white p-4 dark:border-sky-900/60 dark:bg-slate-900 sm:p-6"
    >
      <div className="flex flex-col gap-1">
        <h3 id="sso-handoff-heading" className="text-sm font-semibold text-slate-900 dark:text-slate-100 sm:text-base">
          Uygulama kaydı: bilgi işleme gönderilecekler
        </h3>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 sm:text-sm">
          Microsoft'taki kaydı kurumunuzun kimlik ekibi açar. Aşağıdaki üç adım, kaydın ihtiyaç duyduğu her şeyi bu sitenin adresinden
          kendiliğinden hazırlar: mesajı gönderin, gelen üç değeri bu sayfaya girin.
        </p>
      </div>
      <AddressStep address={address} browserOrigin={browserOrigin} plan={plan} onChange={setTyped} />
      <RedirectStep plan={plan} stored={stored} />
      <MessageStep plan={plan} screenUrl={`${browserOrigin}/entegrasyonlar`} />
    </section>
  );
}
