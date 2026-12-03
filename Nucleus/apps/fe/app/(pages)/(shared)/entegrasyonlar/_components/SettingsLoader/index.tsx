"use client";

import { useEffect, useEffectEvent } from "react";
import { useGenericApiActions } from "@/app/_hooks/UseNucleusApi";
import { useIntegrationsStore } from "../../_store/integrationsStore";

/*
 * Reads what the whole screen shows, once per change: the stored values
 * (GET /secrets/slots) and what the mail service makes of them
 * (GET /biltim/mail/status). Action state is shared by every component that
 * uses the same action, so the sign-in and the mail panels read the answers
 * from there; a save, a delete or a switch bumps the store's `reloads`.
 */
export function SettingsLoader() {
  const actions = useGenericApiActions();
  const { reloads } = useIntegrationsStore();

  const load = useEffectEvent(() => {
    actions.SECRETS_SLOTS?.start({ payload: {} });
    actions.BILTIM_MAIL_STATUS?.start({ payload: {} });
    actions.KURUMSAL_SETTINGS?.start({ payload: {} });
  });

  useEffect(() => {
    load();
  }, [reloads]);

  return null;
}
