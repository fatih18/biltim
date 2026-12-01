import type { DemoSignInAction } from "nucleus-core-ts/fe";

type Start = DemoSignInAction["start"];
type StartConfig = Parameters<Start>[0];
type LoginSuccess = Parameters<NonNullable<StartConfig["onAfterHandle"]>>[0];

/** The host action as this app's API layer hands it over: the answer's `data`, without the `{ success, data }` envelope. */
export type UnwrappedSignInAction = {
  start: (config: {
    payload: StartConfig["payload"];
    onAfterHandle?: (data: LoginSuccess["data"]) => void;
    onErrorHandle?: StartConfig["onErrorHandle"];
  }) => void;
};

/*
 * nucleus's DemoSignInPage reads the answer as `{ success, data }` and treats
 * anything else as a refused link. This app's API layer (UseNucleusApi
 * normalizeEnvelope) unwraps that envelope for every screen, so a sign-in that
 * succeeded (200, session cookies set) was shown as "Bu bağlantı çalışmadı"
 * and never moved on to the home page. Reaching onAfterHandle means the call
 * succeeded, so the envelope is put back here.
 */
export function envelopedSignInAction(action: UnwrappedSignInAction): DemoSignInAction {
  return {
    start: (config) =>
      action.start({
        payload: config.payload,
        onAfterHandle: (data) => config.onAfterHandle?.({ success: true, data }),
        onErrorHandle: config.onErrorHandle,
      }),
  };
}
