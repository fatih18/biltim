"use client";

import { KurumsalPanel } from "./_components/KurumsalPanel";
import { MailSettingsPanel } from "./_components/MailSettingsPanel";
import { SettingsLoader } from "./_components/SettingsLoader";
import { SsoSettingsPanel } from "./_components/SsoSettingsPanel";
import { SsoHandoff } from "./_components/SsoHandoff";

/*
 * Entegrasyonlar: the customer's own accounts the product uses, entered by
 * Merkez Ekip and the system account without anyone touching the server: the Microsoft Entra ID sign-in and
 * the mail account the plan and audit mails go out from.
 *
 * Only Merkez Ekip and the system account open it: the route gate (`_utils/routeAccess`,
 * "integrations") and the menu agree, and the server's `/secrets` routes refuse
 * everyone else on their own. Credentials are stored encrypted on the server
 * and never come back to the browser.
 */
const SECTION = "flex flex-col gap-4 sm:gap-6";
const SECTION_HEADING = "flex flex-col gap-1 border-b border-slate-200 pb-3 dark:border-slate-800";

export default function EntegrasyonlarPage() {
  return (
    <main className="mx-auto flex w-full flex-col gap-6 px-3 py-4 xs:px-4 sm:gap-8 sm:px-6 sm:py-6 md:px-8 lg:max-w-4xl lg:py-8 xl:max-w-5xl">
      <SettingsLoader />
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100 sm:text-2xl">Entegrasyonlar</h1>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Kurumunuzun kendi kimlik sağlayıcısı (OIDC ya da SAML 2.0) ve Microsoft ile girişi, bir de e-posta hesabı. Değerler sunucuda şifreli saklanır, kaydedildikten sonra ekrana geri gelmez;
          değişiklik yeniden başlatma gerekmeden en geç yarım dakika içinde geçerli olur.
        </p>
      </header>

      <section aria-labelledby="kurumsal-heading" className={SECTION}>
        <div className={SECTION_HEADING}>
          <h2 id="kurumsal-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100 sm:text-lg">
            Kurumsal SSO (OIDC / SAML 2.0)
          </h2>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 sm:text-sm">
            Kurumunuzun kendi kimlik sağlayıcısı ile tek oturum açma: ortamı, yöntemi (OIDC ya da SAML 2.0), kullanıcı tipini ve eşleşmeyi bu bölümden siz seçersiniz.
          </p>
        </div>
        <KurumsalPanel />
      </section>

      <section aria-labelledby="sso-heading" className={SECTION}>
        <div className={SECTION_HEADING}>
          <h2 id="sso-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100 sm:text-lg">
            Microsoft ile giriş
          </h2>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 sm:text-sm">Entra ID (Azure AD) ile tek oturum açma.</p>
        </div>
        <SsoHandoff />
        <SsoSettingsPanel />
      </section>

      <section aria-labelledby="mail-heading" className={SECTION}>
        <div className={SECTION_HEADING}>
          <h2 id="mail-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100 sm:text-lg">
            E-posta gönderimi
          </h2>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 sm:text-sm">
            Plan ve denetim postalarının gönderileceği hesap.
          </p>
        </div>
        <MailSettingsPanel />
      </section>
    </main>
  );
}
