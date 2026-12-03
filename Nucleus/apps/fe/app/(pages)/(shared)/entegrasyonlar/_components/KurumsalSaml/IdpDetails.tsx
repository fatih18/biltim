import { insecureAddress } from "../../_utils/kurumsalAddress";
import { SAML_INSECURE_TEXT } from "../../_utils/kurumsalSamlText";
import { NOTE_TONE } from "../../_utils/kurumsalStyle";

type Props = { entityId: string; ssoUrl: string; fingerprints: string[] };

/* What the metadata says, so the administrator can compare it with the IdP team's own console. */
export function IdpDetails({ entityId, ssoUrl, fingerprints }: Props) {
  return (
    <div className="flex flex-col gap-3">
      <dl className="flex flex-col gap-2 text-xs sm:text-sm">
        <div className="flex min-w-0 flex-col gap-0.5 sm:flex-row sm:gap-3">
          <dt className="shrink-0 font-semibold sm:w-40">Entity ID</dt>
          <dd className="min-w-0 break-all font-mono text-[11px] sm:text-xs">{entityId || "—"}</dd>
        </div>
        <div className="flex min-w-0 flex-col gap-0.5 sm:flex-row sm:gap-3">
          <dt className="shrink-0 font-semibold sm:w-40">Giriş adresi</dt>
          <dd className="min-w-0 break-all font-mono text-[11px] sm:text-xs">{ssoUrl || "—"}</dd>
        </div>
        <div className="flex min-w-0 flex-col gap-0.5 sm:flex-row sm:gap-3">
          <dt className="shrink-0 font-semibold sm:w-40">Sertifika parmak izleri</dt>
          <dd className="min-w-0">
            {fingerprints.length === 0 ? (
              "—"
            ) : (
              <ul className="flex flex-col gap-1">
                {fingerprints.map((print) => (
                  <li key={print} className="break-all font-mono text-[11px] sm:text-xs">
                    {print}
                  </li>
                ))}
              </ul>
            )}
          </dd>
        </div>
      </dl>
      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
        Parmak izlerini IdP ekibinin kendi konsolunda gördüğü sertifikayla karşılaştırın; uyuşmuyorsa kaydetmeyin.
      </p>
      {insecureAddress(ssoUrl) ? (
        <p role="status" className={`rounded-md border px-3 py-2 text-xs leading-relaxed ${NOTE_TONE.warn}`}>
          {SAML_INSECURE_TEXT}
        </p>
      ) : null}
    </div>
  );
}
