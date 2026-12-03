"use client";

import { toast } from "sonner";
import { useGenericApiActions } from "@/app/_hooks/UseNucleusApi";
import { serverMessageOf } from "@/app/_utils/planReview";
import { useIntegrationsStore } from "../../_store/integrationsStore";
import { ENV_LABEL, profileOf, readKurumsalView } from "../../_utils/kurumsalSettings";
import { CARD } from "../../_utils/kurumsalStyle";
import { KurumsalChoice } from "../KurumsalChoice";

const OPTIONS = [
  { value: "oidc", label: "OIDC (OpenID Connect)", hint: "SSO ekibi bir Client ID ve Client Secret veriyorsa seçin. Kurulumu en kısa yöntemdir." },
  { value: "saml", label: "SAML 2.0", hint: "SSO ekibi bir IdP metadata (XML) veriyorsa seçin. Bu ekran SP metadata dosyasını hazırlar." },
];

/* "Yöntem": how this environment signs people in. Written to the environment's own scope. */
export function KurumsalMethod() {
  const actions = useGenericApiActions();
  const store = useIntegrationsStore();
  const view = readKurumsalView(actions.KURUMSAL_SETTINGS?.state?.data);
  if (!view) return null;
  const profile = profileOf(view, store.kurumsalProfile);
  const busy = actions.KURUMSAL_CHOICE?.state?.isPending === true;

  const pick = (value: string) => {
    if (value === profile.method) return;
    actions.KURUMSAL_CHOICE?.start({
      payload: { scope: profile.scope, key: "method", value, kind: "text" },
      onAfterHandle: () => {
        toast.success(`${ENV_LABEL[profile.id]} ortamının yöntemi değişti.`);
        store.requestReload();
      },
      onErrorHandle: (error) => {
        toast.error(serverMessageOf(error) ?? "Yöntem değiştirilemedi. Sayfayı yenileyip tekrar deneyin.");
        store.requestReload();
      },
    });
  };

  return (
    <section aria-label="Yöntem" className={CARD}>
      <KurumsalChoice legend="Yöntem" options={OPTIONS} current={profile.method} onPick={pick} disabled={busy} />
    </section>
  );
}
