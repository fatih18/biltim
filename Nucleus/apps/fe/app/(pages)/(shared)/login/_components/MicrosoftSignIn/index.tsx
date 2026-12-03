import { MicrosoftMark } from "./MicrosoftMark";

/*
 * "Microsoft ile giriş yap". A plain link: the browser goes to
 * /auth/oauth/microsoft (rewritten to the API), on to Microsoft and back to the
 * callback, which sets the same session cookies as the password sign-in and
 * lands on the home page. SsoOptions decides whether it is shown.
 */
export function MicrosoftSignIn() {
  return (
    <a
      href="/auth/oauth/microsoft"
      className="inline-flex h-12 w-full items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-900 transition hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100 dark:hover:bg-slate-900"
    >
      <MicrosoftMark />
      Microsoft ile giriş yap
    </a>
  );
}
