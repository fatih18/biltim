import type { KurumsalMethod, KurumsalUserType } from "./kurumsalTypes";

/*
 * The words of the "Kullanıcılar" card: who may sign in, which role a new
 * account gets and how a person is recognised.
 */

export const USER_TYPE_OPTIONS: { value: KurumsalUserType; label: string; hint: string }[] = [
  {
    value: "internal",
    label: "Internal (önerilen)",
    hint: "Yalnız Kullanıcılar ekranında hesabı açılmış kişiler girer. Kurumsal sistemde olup hesabı açılmamış kişi giremez.",
  },
  {
    value: "external",
    label: "External",
    hint: "Kurumsal sistemde doğrulanan kişinin hesabı ilk girişinde kendiliğinden açılır.",
  },
];

export const ROLE_OPTIONS: { value: string; label: string; hint: string }[] = [
  { value: "", label: "Rol verilmez (Merkez Ekip atar)", hint: "Yeni hesap açılır ama Merkez Ekip rol verene kadar bir ekranı açamaz." },
  { value: "Auditor", label: "Denetçi", hint: "Yeni hesap denetim yapabilir." },
  { value: "Field Manager", label: "Saha Sorumlusu", hint: "Yeni hesap kendi lokasyonunun bulgularını görür." },
];

export const EXTERNAL_NOTE =
  "External'da dizindeki herkesin hesabı açılabilir. Aşağıdaki Zorunlu claim'ler kutusuna bir grup ya da özellik şartı (ör. groups=5s-kullanicilari) yazmanız önerilir; yoksa kurumsal sistemde doğrulanan herkes giriş yapıp hesap açar.";

export const MATCH_NOTE =
  "Bu alanın değeri kişinin bu uygulamadaki e-posta adresi olmalı. Alan bir kullanıcı adıysa (ör. ahmet.yilmaz) \"Eklenecek alan adı\" ile e-postaya çevrilir. sub ya da uuid gibi e-posta olmayan bir kimlik, önceden açılmış bir hesapla eşleşemez.";

export function matchPresets(method: KurumsalMethod): string[] {
  return method === "saml" ? ["NameID", "email", "mail"] : ["email", "preferred_username", "upn", "sub"];
}

/** The role in words the SSO team and the administrator read. */
export function roleLabel(role: string): string {
  return ROLE_OPTIONS.find((option) => option.value === role)?.label ?? "";
}

/** Who may sign in once the switch is on. */
export function whoSignsIn(userType: KurumsalUserType): string {
  return userType === "external"
    ? "Kurumsal sistemde doğrulanan herkes girebilir; hesabı yoksa ilk girişte açılır."
    : "Yalnız Kullanıcılar ekranında hesabı açılmış kişiler girebilir.";
}
