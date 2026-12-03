"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { useGenericApiActions } from "@/app/_hooks/UseNucleusApi";
import { useIntegrationsStore } from "../../_store/integrationsStore";
import { kurumsalRedirectUri } from "../../_utils/kurumsalHandoff";
import { profileOf, readKurumsalView } from "../../_utils/kurumsalSettings";
import { CARD, CARD_TITLE } from "../../_utils/kurumsalStyle";
import { KurumsalSaml } from "../KurumsalSaml";
import { KurumsalSwitch } from "../KurumsalSwitch";
import { KurumsalField } from "./KurumsalField";

/*
 * "Bağlantı bilgileri" of the environment being edited. OIDC: the four values
 * the SSO team hands over and the optional ones behind "Gelişmiş". SAML: the
 * IdP metadata (KurumsalSaml). Every value belongs to this environment only.
 */
export function KurumsalFields() {
  const actions = useGenericApiActions();
  const store = useIntegrationsStore();
  const [origin, setOrigin] = useState("");
  const readOrigin = useEffectEvent(() => setOrigin(window.location.origin));

  useEffect(() => {
    readOrigin();
  }, []);

  const view = readKurumsalView(actions.KURUMSAL_SETTINGS?.state?.data);
  if (!view) return null;
  const profile = profileOf(view, store.kurumsalProfile);
  if (profile.method === "saml") return <KurumsalSaml />;

  const { effective } = profile;
  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      <section aria-label="Bağlantı bilgileri" className={CARD}>
        <h3 className={`mb-3 ${CARD_TITLE}`}>Bağlantı bilgileri</h3>
        <ul className="flex flex-col">
          <KurumsalField profile={profile} fieldKey="issuer" />
          <KurumsalField profile={profile} fieldKey="clientId" />
          <KurumsalField profile={profile} fieldKey="clientSecret" />
          <KurumsalField profile={profile} fieldKey="redirectUri" suggestion={origin ? kurumsalRedirectUri(origin) : ""} />
        </ul>
      </section>

      <details className={`${CARD} group`}>
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-lg text-sm font-semibold text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 dark:text-slate-100">
          <span>Gelişmiş</span>
          <span className="text-xs font-normal text-slate-500 group-open:hidden dark:text-slate-400">Çoğu kurulumda gerekmez</span>
        </summary>
        <div className="mt-3 flex flex-col gap-4">
          <ul className="flex flex-col">
            <KurumsalField profile={profile} fieldKey="scopes" effective={effective.scopes} />
            <KurumsalField profile={profile} fieldKey="logoutUrl" effective={effective.logoutUrl} />
          </ul>
          <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
            <KurumsalSwitch settingKey="requireVerifiedEmail" scope={profile.scope} checked={effective.requireVerifiedEmail} />
          </div>
          <ul className="flex flex-col border-t border-slate-200 pt-4 dark:border-slate-800">
            <KurumsalField profile={profile} fieldKey="authorizationUrl" />
            <KurumsalField profile={profile} fieldKey="tokenUrl" />
            <KurumsalField profile={profile} fieldKey="jwksUrl" />
          </ul>
        </div>
      </details>
    </div>
  );
}
