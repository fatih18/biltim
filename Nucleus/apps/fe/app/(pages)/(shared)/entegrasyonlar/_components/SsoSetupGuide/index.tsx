/*
 * The steps the customer's IT department follows in the Entra portal, in the
 * order the portal shows them, plus what happens on this side. Kept on the
 * screen because the person who receives the IDs is the one who enters them.
 */
const STEPS: readonly string[] = [
  "Entra ID > App registrations > New registration. Supported account types: yalnız bu kuruluş (Single tenant).",
  "Authentication > Add a platform > Web. Redirect URI olarak aşağıdaki Redirect URI alanındaki adresi harfi harfine girin.",
  "Certificates & secrets > New client secret. Oluşan Value değerini hemen kopyalayın; Entra onu bir daha göstermez.",
  "API permissions: Microsoft Graph > User.Read (Delegated) yeterli; varsayılan olarak gelir.",
  "Overview ekranındaki Directory (tenant) ID ve Application (client) ID ile secret'ı aşağıya girin, sonra Bağlantıyı dene.",
  "Microsoft ile yalnız Kullanıcılar ekranında hesabı açılmış kişiler girer: hesaptaki e-posta, Microsoft'taki e-posta ile aynı olmalı. Rolleri yine Kullanıcılar ekranından verilir.",
];

export function SsoSetupGuide() {
  return (
    <details className="group rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
      <summary className="-my-1.5 cursor-pointer select-none py-3 text-sm font-semibold text-slate-900 marker:text-sky-600 dark:text-slate-100 dark:marker:text-sky-400">
        Kurulum adımları (müşteri bilgi işlemi için)
      </summary>
      <ol className="mt-3 flex list-decimal flex-col gap-2 pl-5 text-xs leading-relaxed text-slate-700 dark:text-slate-300 sm:text-sm">
        {STEPS.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </details>
  );
}
