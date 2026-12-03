"use client";

import { useId, useState } from "react";
import { useGenericApiActions } from "@/app/_hooks/UseNucleusApi";
import { useIntegrationsStore } from "../../_store/integrationsStore";
import { readKurumsalTest } from "../../_utils/kurumsalResults";
import { OIDC_TEST_NOTE, SAML_TEST_NOTE } from "../../_utils/kurumsalSamlText";
import { ENV_LABEL, fieldOf, profileOf, readKurumsalView } from "../../_utils/kurumsalSettings";
import { CARD, CARD_TITLE, FIELD_INPUT, HINT, NOTE_TONE } from "../../_utils/kurumsalStyle";
import { kurumsalTestText } from "../../_utils/kurumsalText";
import { IdpDetails } from "../KurumsalSaml/IdpDetails";
import { DiscoveredEndpoints } from "./DiscoveredEndpoints";
import { InsecureResult } from "./InsecureResult";

const TEST_BUTTON =
  "h-11 w-full rounded-lg border border-sky-600 bg-white px-4 text-sm font-semibold text-sky-700 hover:bg-sky-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-sky-400 dark:bg-slate-900 dark:text-sky-300 dark:hover:bg-slate-800 sm:w-auto sm:whitespace-nowrap";

/*
 * "Bağlantı testi" of the environment being edited. OIDC: the server opens the
 * IdP address (the stored one, or one typed here before saving) and looks for
 * its endpoints and signing keys. SAML: the server reads the stored metadata;
 * the real check is a sign-in. The result comes from the action's own state and
 * is shown only after a test was run on this tab.
 */
export function KurumsalTest() {
  const actions = useGenericApiActions();
  const store = useIntegrationsStore();
  const action = actions.KURUMSAL_TEST;
  const [typed, setTyped] = useState<string | null>(null);
  const [ran, setRan] = useState(false);
  const inputId = useId();
  const view = readKurumsalView(actions.KURUMSAL_SETTINGS?.state?.data);
  if (!view) return null;

  const profile = profileOf(view, store.kurumsalProfile);
  const saml = profile.method === "saml";
  const address = typed ?? fieldOf(profile, "issuer").value;
  const pending = action?.state?.isPending === true;
  const test = ran && !pending ? readKurumsalTest(action?.state?.data) : null;
  const failedRequest = ran && !pending && !test && action?.state?.error != null;
  const result = test ? kurumsalTestText(test) : null;
  const tone = result?.ok ? NOTE_TONE.ok : NOTE_TONE.problem;

  const run = () => {
    if (pending) return;
    if (saml) action?.start({ payload: { profile: profile.id } });
    else if (address.trim()) action?.start({ payload: { profile: profile.id, issuer: address.trim() } });
    else return;
    setRan(true);
  };

  return (
    <section aria-label={`Kurumsal SSO bağlantı testi: ${ENV_LABEL[profile.id]} ortamı`} className={CARD}>
      <h3 className={CARD_TITLE}>Bağlantı testi: {ENV_LABEL[profile.id]} ortamı</h3>
      <p className={`mb-3 mt-1 ${HINT}`}>
        {saml
          ? "Sunucu bu ortamın kayıtlı IdP metadata'sını okur ve ne bulduğunu gösterir."
          : "Kimse giriş yapmadan sunucu IdP adresini açar ve imza anahtarlarını arar. Kaydetmeden önce yeni bir adresi de deneyebilirsiniz."}
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          run();
        }}
        className="flex flex-col gap-3"
      >
        {saml ? null : (
          <>
            <label htmlFor={inputId} className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Denenecek IdP adresi
            </label>
            <input
              id={inputId}
              type="text"
              value={address}
              onChange={(event) => setTyped(event.target.value)}
              placeholder="https://sso.kurum.com.tr/idp"
              autoComplete="off"
              spellCheck={false}
              className={FIELD_INPUT}
            />
          </>
        )}
        <button type="submit" disabled={(!saml && !address.trim()) || pending} className={TEST_BUTTON}>
          {pending ? "Deneniyor..." : saml ? "Metadata'yı dene" : "Adresi dene"}
        </button>
      </form>
      {result && test ? (
        <div className="mt-3 flex flex-col gap-2">
          <div role="status" className={`rounded-lg border px-3 py-2 text-xs leading-relaxed sm:text-sm ${tone}`}>
            <p className="font-medium">{result.headline}</p>
            <p className="mt-1 break-words">{result.detail}</p>
            {result.ok && saml ? (
              <div className="mt-3 border-t border-emerald-300 pt-2 dark:border-emerald-900/70">
                <IdpDetails entityId={test.entityId} ssoUrl={test.ssoUrl} fingerprints={test.fingerprints} />
              </div>
            ) : null}
            {result.ok && !saml ? <DiscoveredEndpoints view={test} /> : null}
          </div>
          <InsecureResult names={test.insecure} />
        </div>
      ) : null}
      {failedRequest ? (
        <p role="status" className={`mt-3 rounded-lg border px-3 py-2 text-xs leading-relaxed sm:text-sm ${NOTE_TONE.problem}`}>
          Sunucu bu denemeyi yapamadı ya da cevap okunamadı. Bağlantınızı kontrol edip tekrar deneyin; sürerse sunucunun yeni sürümde olduğunu sistem yöneticisinden doğrulayın.
        </p>
      ) : null}
      <p className={`mt-3 ${HINT}`}>{saml ? SAML_TEST_NOTE : OIDC_TEST_NOTE}</p>
    </section>
  );
}
