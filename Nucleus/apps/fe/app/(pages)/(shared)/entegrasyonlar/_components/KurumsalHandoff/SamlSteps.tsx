"use client";

import { toast } from "sonner";
import { copyText } from "@/app/_utils/copyText";
import { downloadXml, spMetadataFileName } from "../../_utils/kurumsalDownload";
import type { KurumsalPlan } from "../../_utils/kurumsalHandoff";
import { type KurumsalProfileView, fieldOf } from "../../_utils/kurumsalSettings";
import { HINT, NOTE_TONE } from "../../_utils/kurumsalStyle";
import { PRIMARY, SECONDARY } from "../../_utils/ssoHandoffText";
import { KurumsalField } from "../KurumsalFields/KurumsalField";
import { AddressRow } from "./AddressRow";

/*
 * Step 2 for SAML: the ACS URL, the Entity ID and the SP metadata file the SSO
 * team imports. The file is the server's `saml.spMetadataXml`; it is only
 * offered once the ACS URL is saved, because the file carries the saved one.
 */
export function SamlSteps({ plan, profile }: { plan: KurumsalPlan; profile: KurumsalProfileView }) {
  const stored = fieldOf(profile, "samlAcsUrl").value.trim();
  const xml = profile.saml.spMetadataXml;
  const ready = stored !== "" && xml !== "";

  const download = () => downloadXml(spMetadataFileName(profile.id), xml);
  const copy = () => {
    copyText(xml).then((copied) => {
      if (copied) toast.success("SP metadata kopyalandı.");
      else toast.error("Kopyalanamadı; dosyayı indirip gönderin.");
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <AddressRow step="2" title="ACS URL" value={plan.acsUri} stored={stored} fieldKey="samlAcsUrl" scope={profile.scope} savable={plan.savable} />
      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Entity ID</p>
        <ul className="flex flex-col">
          <KurumsalField profile={profile} fieldKey="samlEntityId" effective={profile.effective.samlEntityId} />
        </ul>
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">SP metadata</p>
        <p className={HINT}>SSO ekibi bu dosyayı içe aktarır; Entity ID ve ACS URL içindedir. Dosyayı iletirken mesajın yanına ekleyin.</p>
        <div className="flex flex-col gap-2 xs:flex-row">
          <button type="button" onClick={download} disabled={!ready} className={PRIMARY}>
            SP metadata'yı indir
          </button>
          <button type="button" onClick={copy} disabled={!ready} className={SECONDARY}>
            SP metadata'yı kopyala
          </button>
        </div>
        {!ready ? (
          <p role="status" className={`rounded-md border px-3 py-2 text-xs leading-relaxed ${NOTE_TONE.warn}`}>
            Önce yukarıdaki ACS URL'yi kaydedin; dosya kayıtlı adresle üretilir, kaydedilmemiş adresle üretilen dosya IdP'de hatalı kayıt açar.
          </p>
        ) : null}
      </div>
    </div>
  );
}
