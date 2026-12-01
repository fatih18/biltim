"use client";

import { SsoSettingsPanel } from "./_components/SsoSettingsPanel";
import { SsoSetupGuide } from "./_components/SsoSetupGuide";

/*
 * Giriş Ayarları: Microsoft Entra ID (Azure AD) ile girişin bilgileri.
 *
 * Only the godmin opens it: the route gate (`_utils/routeAccess`, "sso-settings")
 * and the menu agree, and the server's `/secrets` routes refuse everyone else
 * on their own. The values are stored encrypted on the server and never come
 * back to the browser.
 */
export default function GirisAyarlariPage() {
  return (
    <main className="mx-auto flex w-full flex-col gap-4 px-3 py-4 xs:px-4 sm:gap-6 sm:px-6 sm:py-6 md:px-8 lg:max-w-4xl lg:py-8 xl:max-w-5xl">
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100 sm:text-2xl">Giriş Ayarları</h1>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Microsoft (Entra ID) ile tek oturum açma. Değerler sunucuda şifreli saklanır, kaydedildikten sonra ekrana geri gelmez;
          değişiklik yeniden başlatma gerekmeden en geç yarım dakika içinde geçerli olur.
        </p>
      </header>
      <SsoSetupGuide />
      <SsoSettingsPanel />
    </main>
  );
}
