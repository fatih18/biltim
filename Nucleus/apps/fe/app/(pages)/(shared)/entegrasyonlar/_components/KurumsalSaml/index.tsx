"use client";

import { type FormEvent, useId, useState } from "react";
import { toast } from "sonner";
import { confirmDialog } from "@/app/_components/Global/ConfirmDialog";
import { useGenericApiActions } from "@/app/_hooks/UseNucleusApi";
import { serverMessageOf } from "@/app/_utils/planReview";
import { useIntegrationsStore } from "../../_store/integrationsStore";
import { readIdpMetadata } from "../../_utils/kurumsalResults";
import { idpFailureText } from "../../_utils/kurumsalSamlText";
import { ENV_LABEL, fieldOf, profileOf, readKurumsalView } from "../../_utils/kurumsalSettings";
import { CARD, CARD_TITLE, DANGER, FIELD_INPUT, HINT, NOTE_TONE, TEXTAREA } from "../../_utils/kurumsalStyle";
import { PRIMARY, SECONDARY } from "../../_utils/ssoHandoffText";
import { IdpDetails } from "./IdpDetails";

/*
 * "Bağlantı bilgileri" for SAML: the IdP's metadata. The administrator pastes
 * the XML or gives its address; the server reads it (nothing is stored by the
 * read), the screen shows what it found for comparison, and only then is it
 * saved to this environment. Stored metadata is shown from the server's answer.
 */
export function KurumsalSaml() {
  const actions = useGenericApiActions();
  const store = useIntegrationsStore();
  const [xml, setXml] = useState("");
  const [url, setUrl] = useState("");
  const xmlId = useId();
  const urlId = useId();
  const view = readKurumsalView(actions.KURUMSAL_SETTINGS?.state?.data);
  const read = actions.KURUMSAL_IDP_METADATA;
  const reading = read?.state?.isPending === true;
  const saving = actions.KURUMSAL_CHOICE?.state?.isPending === true;
  if (!view) return null;

  const profile = profileOf(view, store.kurumsalProfile);
  const env = ENV_LABEL[profile.id];
  const stored = fieldOf(profile, "samlIdpMetadata").set;
  const typed = xml.trim() !== "" || url.trim() !== "";
  const result = typed && !reading ? readIdpMetadata(read?.state?.data) : null;
  const readFailed = typed && !reading && !result && read?.state?.error != null;

  const run = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!typed || reading) return;
    read?.start({ payload: xml.trim() ? { xml: xml.trim() } : { url: url.trim() } });
  };

  const save = () => {
    if (!result?.ok || saving) return;
    actions.KURUMSAL_CHOICE?.start({
      payload: { scope: profile.scope, key: "samlIdpMetadata", value: result.xml, kind: "text" },
      onAfterHandle: () => {
        setXml("");
        setUrl("");
        toast.success(`IdP metadata'sı ${env} ortamına kaydedildi.`);
        store.requestReload();
      },
      onErrorHandle: (error) => toast.error(serverMessageOf(error) ?? "IdP metadata'sı kaydedilemedi. Sayfayı yenileyip tekrar deneyin."),
    });
  };

  const remove = async () => {
    const confirmed = await confirmDialog({
      title: "IdP metadata'sı silinsin mi?",
      message: `${env} ortamında SAML girişi, yeni bir metadata kaydedilene kadar çalışmaz.`,
      confirmLabel: "Sil",
      cancelLabel: "Vazgeç",
      tone: "danger",
    });
    if (!confirmed) return;
    actions.KURUMSAL_CLEAR?.start({
      payload: { scope: profile.scope, key: "samlIdpMetadata" },
      onAfterHandle: () => {
        toast.success("IdP metadata'sı silindi.");
        store.requestReload();
      },
      onErrorHandle: (error) => toast.error(serverMessageOf(error) ?? "IdP metadata'sı silinemedi."),
    });
  };

  const idp = profile.saml.idp;
  return (
    <section aria-label="Bağlantı bilgileri" className={`${CARD} flex flex-col gap-4`}>
      <h3 className={CARD_TITLE}>Bağlantı bilgileri: IdP metadata</h3>
      <p className={HINT}>
        SSO ekibinin {env} ortamı için verdiği IdP metadata'sını (XML) aşağıya yapıştırın ya da metadata adresini yazın. Önce okunur ve ne bulunduğu gösterilir; siz onaylayınca kaydedilir.
      </p>

      {stored ? (
        <div className="flex flex-col gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-800">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Kayıtlı IdP metadata'sı</p>
          {idp?.ok ? (
            <IdpDetails entityId={idp.entityId} ssoUrl={idp.ssoUrl} fingerprints={idp.fingerprints} />
          ) : (
            <p role="status" className={`rounded-md border px-3 py-2 text-xs leading-relaxed ${NOTE_TONE.problem}`}>
              Kayıtlı metadata okunamıyor. {idpFailureText(idp?.code ?? "")}
            </p>
          )}
          <button type="button" onClick={remove} className={`${DANGER} sm:w-fit`}>
            Metadata'yı sil
          </button>
        </div>
      ) : (
        <p role="status" className={`rounded-md border px-3 py-2 text-xs leading-relaxed ${NOTE_TONE.warn}`}>
          {env} ortamı için IdP metadata'sı kayıtlı değil. Metadata girilene kadar SAML girişi çalışmaz.
        </p>
      )}

      <form onSubmit={run} className="flex flex-col gap-3">
        <label htmlFor={xmlId} className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          {stored ? "Yeni IdP metadata XML'i" : "IdP metadata XML'i"}
        </label>
        <textarea
          id={xmlId}
          value={xml}
          onChange={(event) => setXml(event.target.value)}
          rows={5}
          spellCheck={false}
          placeholder="<EntityDescriptor ...>"
          className={TEXTAREA}
        />
        <label htmlFor={urlId} className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          ya da metadata adresi
        </label>
        <input
          id={urlId}
          type="text"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://sso.kurum.com.tr/idp/saml/metadata"
          autoComplete="off"
          spellCheck={false}
          className={FIELD_INPUT}
        />
        <button type="submit" disabled={!typed || reading} className={`${SECONDARY} sm:w-fit`}>
          {reading ? "Okunuyor..." : "Metadata'yı oku"}
        </button>
      </form>

      {result ? (
        <div role="status" className={`flex flex-col gap-3 rounded-lg border px-3 py-3 text-xs leading-relaxed sm:text-sm ${result.ok ? NOTE_TONE.ok : NOTE_TONE.problem}`}>
          {result.ok ? (
            <>
              <p className="font-medium">Metadata okundu. Bulunanlar:</p>
              <IdpDetails entityId={result.entityId} ssoUrl={result.ssoUrl} fingerprints={result.fingerprints} />
              <button type="button" onClick={save} disabled={saving} className={`${PRIMARY} sm:w-fit`}>
                {saving ? "Kaydediliyor..." : `Bu metadata'yı ${env} ortamına kaydet`}
              </button>
            </>
          ) : (
            <p>{idpFailureText(result.code)}{result.detail ? ` Teknik ayrıntı: ${result.detail}` : ""}</p>
          )}
        </div>
      ) : null}
      {readFailed ? (
        <p role="status" className={`rounded-md border px-3 py-2 text-xs leading-relaxed ${NOTE_TONE.problem}`}>
          Sunucu bu okumayı yapamadı ya da cevap okunamadı. Bağlantınızı kontrol edip tekrar deneyin; sürerse sunucunun yeni sürümde olduğunu sistem yöneticisinden doğrulayın.
        </p>
      ) : null}
    </section>
  );
}
