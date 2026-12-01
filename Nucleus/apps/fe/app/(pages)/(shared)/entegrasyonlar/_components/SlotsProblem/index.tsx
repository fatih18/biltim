"use client";

import { useIntegrationsStore } from "../../_store/integrationsStore";

/*
 * The stored values could not be read. 503 means the server's encrypted store
 * is off (no master key); 403 means the caller is neither Merkez Ekip nor the system account. Both are said
 * in words, with another try.
 */
export function SlotsProblem({ code }: { code: number }) {
  const store = useIntegrationsStore();
  const message =
    code === 503
      ? "Sunucunun şifreli kimlik bilgisi deposu kapalı: ana anahtar bulunamadı. Arka ucun .env dosyasında SESSION_TOKEN_SECRET (ya da NUCLEUS_SECRETS_KEY) tanımlı olmalı; tanımlandıktan sonra arka uç yeniden başlatılır. Bu adımı sistem yöneticisi yapar."
      : code === 403
        ? "Bu ayarları Merkez Ekip ve sistem hesabı görebilir ve değiştirebilir. Rolünüz yeni verildiyse çıkış yapıp yeniden girin."
        : "Ayarlar okunamadı. Bağlantınızı kontrol edip tekrar deneyin.";
  return (
    <section
      role="alert"
      className="flex flex-col gap-3 rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200 sm:flex-row sm:items-center sm:justify-between sm:p-5"
    >
      <p className="min-w-0 break-words leading-relaxed">{message}</p>
      <button
        type="button"
        onClick={() => store.requestReload()}
        className="h-11 shrink-0 rounded-lg border border-rose-300 bg-white px-4 text-sm font-semibold text-rose-800 hover:bg-rose-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-500 dark:border-rose-800 dark:bg-slate-900 dark:text-rose-200 dark:hover:bg-slate-800"
      >
        Tekrar dene
      </button>
    </section>
  );
}
