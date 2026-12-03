import type { IdpMetadataCode } from "./kurumsalResults";

/*
 * The words about SAML IdP metadata: one sentence per failure code saying what
 * went wrong and what to do, and the plain-http warning for the sign-in address.
 */

export const IDP_CODE_TEXT: Record<Exclude<IdpMetadataCode, "ok">, string> = {
  empty: "Metadata girilmedi. SSO ekibinin verdiği XML'i kutuya yapıştırın ya da metadata adresini yazın.",
  saml_xml: "Yapıştırılan metin geçerli bir XML değil. SSO ekibinden metadata dosyasını isteyin ve içeriğini eksiksiz yapıştırın; tırnak ya da satır kesilmemiş olmalı.",
  saml_metadata:
    "XML okundu ama SAML IdP metadata'sı değil ya da giriş adresi ve imza sertifikası eksik. SSO ekibine \"IdP SAML 2.0 metadata\" belgesini (EntityDescriptor) isteyin.",
  fetch_failed:
    "Sunucu metadata adresini açamadı. Adresi kontrol edin; uygulama sunucusunun o adrese erişebildiğini müşteri bilgi işleminden doğrulayın ya da XML'i dosyadan yapıştırın.",
  too_large: "Metadata beklenenden büyük. Yalnız IdP'nin kendi metadata belgesini yapıştırın; SSO ekibi birden çok kayıt içeren bir dosya verdiyse yalnız bu uygulamanın IdP'sine ait bölümü isteyin.",
};

export function idpFailureText(code: string): string {
  const known = Object.entries(IDP_CODE_TEXT).find(([key]) => key === code);
  return known ? known[1] : "Metadata okunamadı. Metni ya da adresi kontrol edip yeniden deneyin.";
}

export const SAML_TEST_NOTE =
  "SAML'de sunucu yalnız kayıtlı IdP metadata'sını okur; imza ve yanıt denetimi gerçek bir girişte yapılır. Kaydettikten sonra gizli pencerede \"Kurumsal hesapla giriş yap\" ile deneyin.";

export const OIDC_TEST_NOTE =
  "Client ID ve Client Secret ancak gerçek bir girişte denetlenir: kaydettikten sonra gizli pencerede 'Kurumsal hesapla giriş yap' ile deneyin.";

export const SAML_INSECURE_TEXT =
  "IdP giriş adresi düz http ve bu bilgisayarın dışına gidiyor. Giriş yanıtları şifresiz taşınır, ağdaki herkes okuyabilir. IdP ekibinden https adresi içeren bir metadata isteyin.";
