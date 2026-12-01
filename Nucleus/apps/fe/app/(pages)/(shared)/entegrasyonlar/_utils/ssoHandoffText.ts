import type { AddressVerdict } from "./ssoHandoff";

/*
 * The words of the "Uygulama kaydı" box: what the typed site address means
 * for Microsoft sign-in, and what has to happen next, by whom.
 */

export type VerdictTone = "ok" | "warn" | "problem";

export const VERDICT_TEXT: Record<AddressVerdict, { tone: VerdictTone; headline: string; detail: string }> = {
  ok: {
    tone: "ok",
    headline: "Microsoft bu adresi kabul eder",
    detail: "Redirect URI aşağıda hazır. Kaydedin ve mesajı bilgi işleme gönderin.",
  },
  loopback: {
    tone: "warn",
    headline: "localhost yalnız bu bilgisayarda çalışır",
    detail: "Kullanıcıların siteyi açtığı adresi yazın; kayıt o adresle açılmalı.",
  },
  http_name: {
    tone: "warn",
    headline: "Site düz http: bu ada bir sertifika gerekiyor",
    detail:
      "Microsoft localhost dışında yalnız https kabul eder. Redirect URI aynı adın https hâliyle hazırlandı; kayıt şimdiden açılabilir, giriş sertifika kurulunca çalışır. Mesaj bu ön koşulu da içeriyor.",
  },
  http_ip: {
    tone: "problem",
    headline: "Site bir IP adresinde ve düz http: önce bir alan adı ve sertifika gerekiyor",
    detail:
      "Microsoft localhost dışında yalnız https kabul eder ve IP adresine sertifika verilmez. Mesaj, bilgi işlemden bir iç alan adı ve sertifika ister. Alan adı belli olunca yukarıya https://<alan adı> olarak yazın; Redirect URI kendiliğinden oluşur.",
  },
  invalid: {
    tone: "problem",
    headline: "Adres okunamadı",
    detail: "https://5s.firma.com.tr biçiminde, kullanıcıların tarayıcıya yazdığı adresi girin.",
  },
};

export const TONE_CLASS: Record<VerdictTone, { box: string; title: string; text: string }> = {
  ok: {
    box: "border-emerald-300 bg-emerald-50 dark:border-emerald-900/70 dark:bg-emerald-950/30",
    title: "text-emerald-900 dark:text-emerald-200",
    text: "text-emerald-800 dark:text-emerald-300",
  },
  warn: {
    box: "border-amber-300 bg-amber-50 dark:border-amber-900/70 dark:bg-amber-950/30",
    title: "text-amber-900 dark:text-amber-200",
    text: "text-amber-800 dark:text-amber-300",
  },
  problem: {
    box: "border-rose-300 bg-rose-50 dark:border-rose-900/70 dark:bg-rose-950/30",
    title: "text-rose-900 dark:text-rose-200",
    text: "text-rose-800 dark:text-rose-300",
  },
};

/** How the stored redirect URI compares with the one built from the address. */
export function storedRedirectText(stored: string, built: string, savable: boolean): string {
  if (!savable) return "Alan adı belli olunca Redirect URI burada oluşur ve tek tuşla kaydedilir.";
  if (!stored) return "Henüz kaydedilmedi.";
  return stored === built ? "Kayıtlı Redirect URI bununla aynı." : `Kayıtlı değer farklı: ${stored}`;
}

export const BUTTON =
  "inline-flex h-11 min-w-11 items-center justify-center rounded-lg px-4 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 disabled:cursor-not-allowed disabled:opacity-50";
export const PRIMARY = `${BUTTON} bg-sky-700 text-white hover:bg-sky-600 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400`;
export const SECONDARY = `${BUTTON} border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800`;
