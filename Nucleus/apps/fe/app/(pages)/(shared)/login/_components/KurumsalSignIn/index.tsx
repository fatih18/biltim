/*
 * "Kurumsal hesapla giriş yap". A plain link to /auth/kurumsal/start (rewritten
 * to the API), which sends the browser to the corporate identity provider and
 * back; the session cookies are the same as the password sign-in. SsoOptions
 * decides whether it is shown.
 */
export function KurumsalSignIn() {
  return (
    <a
      href="/auth/kurumsal/start"
      className="inline-flex h-12 w-full items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-900 transition hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100 dark:hover:bg-slate-900"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-[18px] w-[18px] shrink-0"
      >
        <path d="M4 21V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v16" />
        <path d="M14 10h5a1 1 0 0 1 1 1v10" />
        <path d="M2 21h20" />
        <path d="M8 8h2M8 12h2M8 16h2" />
      </svg>
      Kurumsal hesapla giriş yap
    </a>
  );
}
