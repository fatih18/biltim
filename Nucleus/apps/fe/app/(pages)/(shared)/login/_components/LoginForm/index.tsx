"use client";

import { useStore } from "@store/globalStore";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { FiEye, FiLock, FiMail } from "react-icons/fi";
import { useGenericApiActions } from "@/app/_hooks/UseNucleusApi";
import { rememberSignedInUser } from "@/app/_utils/offlineIdentity";
import { browserDeviceId } from "../../_utils/browserDeviceId";
import { loginErrorText } from "../../_utils/loginErrorText";

const INPUT =
  "h-12 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/60 pl-12 text-sm font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none ring-sky-500/40 focus:border-sky-400 focus:ring-2";

const fieldOf = (data: FormData, name: string): string => {
  const value = data.get(name);
  return typeof value === "string" ? value : "";
};

/** E-mail and password sign-in (POST /auth/login), then the session read (/auth/me). */
export function LoginForm() {
  const router = useRouter();
  const actions = useGenericApiActions();
  const store = useStore();
  const [formError, setFormError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>): undefined {
    event.preventDefault();
    setFormError(null);
    const data = new FormData(event.currentTarget);

    actions.LOGIN_V2?.start({
      payload: { email: fieldOf(data, "email"), password: fieldOf(data, "password"), deviceHint: browserDeviceId() },
      onAfterHandle: () => {
        actions.GET_ME_V2?.start({
          // /auth/me takes nothing; 0.10 still requires the field to be present.
          payload: {},
          onAfterHandle: (meData) => {
            if (meData) {
              store.user = meData;
              store.isLoginChecked = true;
              // LoginChecker skips its own read once store.user is set, so the offline copy is kept here.
              rememberSignedInUser(meData);
            }
            router.push("/");
          },
          onErrorHandle: () => {
            // The password was accepted and the session read failed: bouncing back silently looks like a wrong password.
            store.user = undefined;
            store.isLoginChecked = false;
            setFormError("Giriş yapıldı ancak oturum bilgileri alınamadı. Lütfen tekrar deneyin.");
          },
        });
      },
      // The server says why (wrong password, locked, rate-limited); say it on screen.
      onErrorHandle: (error, code) => setFormError(loginErrorText(error, code)),
    });

    return undefined;
  }

  const isPending = actions.LOGIN_V2?.state?.isPending === true;

  return (
    <form className="space-y-6" onSubmit={handleSubmit}>
      <fieldset>
        <label htmlFor="login-email" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          Email
        </label>
        <div className="relative mt-2">
          <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-sky-700 dark:text-sky-300">
            <FiMail className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
          <input id="login-email" type="email" name="email" autoComplete="email" placeholder="example@mail.com" required className={`${INPUT} pr-4`} />
        </div>
      </fieldset>

      <fieldset>
        <label htmlFor="login-password" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          Şifre
        </label>
        <div className="relative mt-2">
          <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-sky-700 dark:text-sky-300">
            <FiLock className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
          <input id="login-password" type="password" name="password" autoComplete="current-password" placeholder="••••••••" required className={`${INPUT} pr-12`} />
          <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-slate-500 dark:text-slate-400">
            <FiEye className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
        </div>
      </fieldset>

      {formError ? (
        <p
          role="alert"
          aria-live="assertive"
          className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
        >
          {formError}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isPending}
        className="inline-flex h-12 w-full items-center justify-center rounded-lg bg-sky-500 px-4 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 disabled:cursor-not-allowed disabled:opacity-70 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
      >
        {isPending ? "Giriş yapılıyor..." : "Giriş Yap"}
      </button>

      <div className="flex items-center justify-between text-xs">
        <label className="flex min-h-6 cursor-pointer items-center gap-2 py-1 font-medium text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            name="remember"
            className="h-4 w-4 rounded border-slate-400 bg-white text-sky-700 focus:ring-sky-400 dark:border-slate-600 dark:bg-slate-950/60 dark:text-sky-400"
          />
          Beni Hatırla
        </label>
      </div>
    </form>
  );
}
