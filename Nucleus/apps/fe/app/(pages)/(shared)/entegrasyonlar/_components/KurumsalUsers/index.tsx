"use client";

import { toast } from "sonner";
import { useGenericApiActions } from "@/app/_hooks/UseNucleusApi";
import { serverMessageOf } from "@/app/_utils/planReview";
import { useIntegrationsStore } from "../../_store/integrationsStore";
import { ENV_LABEL, profileOf, readKurumsalView } from "../../_utils/kurumsalSettings";
import { CARD, CARD_TITLE, HINT, NOTE_TONE } from "../../_utils/kurumsalStyle";
import { EXTERNAL_NOTE, ROLE_OPTIONS, USER_TYPE_OPTIONS } from "../../_utils/kurumsalUserText";
import { KurumsalChoice } from "../KurumsalChoice";
import { ClaimMapping } from "./ClaimMapping";

/*
 * "Kullanıcılar": who may sign in (Internal: only pre-opened accounts, External:
 * accounts open on first sign-in, with an optional role) and how a person is
 * recognised. Every value belongs to the environment being edited.
 */
export function KurumsalUsers() {
  const actions = useGenericApiActions();
  const store = useIntegrationsStore();
  const view = readKurumsalView(actions.KURUMSAL_SETTINGS?.state?.data);
  if (!view) return null;
  const profile = profileOf(view, store.kurumsalProfile);
  const { effective } = profile;
  const busy = actions.KURUMSAL_CHOICE?.state?.isPending === true || actions.KURUMSAL_CLEAR?.state?.isPending === true;
  const roles = ROLE_OPTIONS.filter((option) => option.value === "" || view.defaultRoles.length === 0 || view.defaultRoles.includes(option.value));
  const done = (message: string) => () => {
    toast.success(message);
    store.requestReload();
  };
  const failed = (message: string) => (error: Parameters<typeof serverMessageOf>[0]) => {
    toast.error(serverMessageOf(error) ?? message);
    store.requestReload();
  };

  const pickType = (value: string) => {
    if (value === effective.userType) return;
    actions.KURUMSAL_CHOICE?.start({
      payload: { scope: profile.scope, key: "userType", value, kind: "text" },
      onAfterHandle: done(`${ENV_LABEL[profile.id]} ortamının kullanıcı tipi değişti.`),
      onErrorHandle: failed("Kullanıcı tipi değiştirilemedi. Sayfayı yenileyip tekrar deneyin."),
    });
  };

  const pickRole = (value: string) => {
    if (value === effective.defaultRole) return;
    const handlers = { onAfterHandle: done("Yeni hesapların rolü değişti."), onErrorHandle: failed("Rol değiştirilemedi. Sayfayı yenileyip tekrar deneyin.") };
    if (value === "") actions.KURUMSAL_CLEAR?.start({ payload: { scope: profile.scope, key: "defaultRole" }, ...handlers });
    else actions.KURUMSAL_CHOICE?.start({ payload: { scope: profile.scope, key: "defaultRole", value, kind: "text" }, ...handlers });
  };

  return (
    <section aria-label="Kullanıcılar" className={`${CARD} flex flex-col gap-4`}>
      <h3 className={CARD_TITLE}>Kullanıcılar</h3>
      <KurumsalChoice legend="Kullanıcı tipi" options={USER_TYPE_OPTIONS} current={effective.userType} onPick={pickType} disabled={busy} />
      {effective.userType === "external" ? (
        <>
          <KurumsalChoice legend="Yeni hesabın rolü" options={roles} current={effective.defaultRole} onPick={pickRole} disabled={busy} />
          <p role="status" className={`rounded-md border px-3 py-2 text-xs leading-relaxed ${NOTE_TONE.warn}`}>
            {EXTERNAL_NOTE}
          </p>
        </>
      ) : (
        <p className={HINT}>Internal'da kimse otomatik oluşturulmaz: kişinin hesabını Merkez Ekip Kullanıcılar ekranından açar, eşleşme e-posta adresiyledir.</p>
      )}
      <ClaimMapping profile={profile} />
    </section>
  );
}
