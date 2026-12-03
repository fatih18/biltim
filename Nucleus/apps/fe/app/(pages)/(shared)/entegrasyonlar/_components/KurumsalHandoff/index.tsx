"use client";

import { useEffect, useEffectEvent, useId, useState } from "react";
import { useGenericApiActions } from "@/app/_hooks/UseNucleusApi";
import { useIntegrationsStore } from "../../_store/integrationsStore";
import { addressOfRedirectUri, kurumsalPlan } from "../../_utils/kurumsalHandoff";
import { ENV_LABEL, fieldOf, profileOf, readKurumsalView } from "../../_utils/kurumsalSettings";
import { CARD_TITLE, FIELD_INPUT, HINT } from "../../_utils/kurumsalStyle";
import { SECONDARY } from "../../_utils/ssoHandoffText";
import { AddressRow } from "./AddressRow";
import { KurumsalMessage } from "./KurumsalMessage";
import { SamlSteps } from "./SamlSteps";

const NOTE = {
  ok: ["border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-900/70 dark:bg-emerald-950/30 dark:text-emerald-200", "Adres uygun. Kaydedin ve mesajı SSO ekibine gönderin."],
  loopback: ["border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/30 dark:text-amber-200", "localhost yalnız bu bilgisayarda çalışır. Kullanıcıların siteyi açtığı adresi yazın; kayıt o adresle açılmalı."],
  http: ["border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/30 dark:text-amber-200", "Site düz http. IdP yalnız https kabul ediyorsa bu adres reddedilir; IdP ekibine sorun. Kaydetmek yine de mümkün."],
  invalid: ["border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-900/70 dark:bg-rose-950/30 dark:text-rose-200", "Adres okunamadı. https://5s.firma.com.tr biçiminde, kullanıcıların tarayıcıya yazdığı adresi girin."],
} as const;

/*
 * "Uygulama kaydı": everything the customer's SSO team needs to register the
 * app for the environment and method chosen above, built from the address the
 * users open, so nobody types a callback address by hand. The address starts as
 * the stored one's origin, else this browser's, and can be changed.
 */
export function KurumsalHandoff() {
  const actions = useGenericApiActions();
  const store = useIntegrationsStore();
  const [browserOrigin, setBrowserOrigin] = useState("");
  const [typed, setTyped] = useState<string | null>(null);
  const inputId = useId();
  const readOrigin = useEffectEvent(() => setBrowserOrigin(window.location.origin));

  useEffect(() => {
    readOrigin();
  }, []);

  const view = readKurumsalView(actions.KURUMSAL_SETTINGS?.state?.data);
  if (!view || !browserOrigin) return null;
  const profile = profileOf(view, store.kurumsalProfile);
  const saml = profile.method === "saml";
  const storedRedirect = fieldOf(profile, "redirectUri").value.trim();
  const storedOrigin = addressOfRedirectUri(storedRedirect) || addressOfRedirectUri(fieldOf(profile, "samlAcsUrl").value.trim());
  const address = typed ?? (storedOrigin || browserOrigin);
  const plan = kurumsalPlan(address);
  const [box, note] = NOTE[plan.verdict];

  return (
    <section
      aria-labelledby="kurumsal-handoff-heading"
      className="flex flex-col gap-5 rounded-xl border border-sky-200 bg-white p-4 dark:border-sky-900/60 dark:bg-slate-900 sm:p-6"
    >
      <div className="flex flex-col gap-1">
        <h3 id="kurumsal-handoff-heading" className={`${CARD_TITLE} sm:text-base`}>
          Uygulama kaydı: {ENV_LABEL[profile.id]} ortamı, {saml ? "SAML 2.0" : "OIDC"}
        </h3>
        <p className={`${HINT} sm:text-sm`}>
          Kayıt kurumunuzun SSO ekibi tarafından açılır. Aşağıdaki üç adım, kaydın ihtiyaç duyduğu her şeyi bu sitenin adresinden kendiliğinden hazırlar.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor={inputId} className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          1. Kullanıcıların siteyi açtığı adres
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id={inputId}
            type="text"
            value={address}
            onChange={(event) => setTyped(event.target.value)}
            autoComplete="off"
            spellCheck={false}
            className={`${FIELD_INPUT} sm:flex-1`}
          />
          {address !== browserOrigin ? (
            <button type="button" onClick={() => setTyped(browserOrigin)} className={SECONDARY}>
              Bu tarayıcının adresi
            </button>
          ) : null}
        </div>
        <p role="status" className={`rounded-lg border px-3 py-2 text-xs leading-relaxed sm:text-sm ${box}`}>
          {note}
        </p>
      </div>

      {saml ? (
        <SamlSteps plan={plan} profile={profile} />
      ) : (
        <AddressRow step="2" title="Redirect URL" value={plan.redirectUri} stored={storedRedirect} fieldKey="redirectUri" scope={profile.scope} savable={plan.savable} />
      )}

      <KurumsalMessage plan={plan} profile={profile} />
    </section>
  );
}
