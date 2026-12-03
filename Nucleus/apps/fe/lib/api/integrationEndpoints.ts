/*
 * Entegrasyonlar uçları (Microsoft ile giriş ve e-posta gönderimi);
 * endpoints.nucleus.ts'in `custom` bloğuna katılır.
 *
 * `/biltim/sso` oturumsuz okunur ve yalnız "giriş düğmesi gösterilsin mi" der
 * (be-nucleus/src/sso/status.ts). `/secrets/*` nucleus'un şifreli kimlik
 * bilgisi deposu, yalnız Merkez Ekip'e ve sistem hesabına açık; değerler hiçbir zaman geri okunmaz,
 * yalnız maskeli önizleme döner. Yol parametreleri (`:scope`, `:key`)
 * payload'daki aynı adlı alanlardan doldurulur.
 *
 * Bir action'ın durumu onu kullanan her bileşende ortaktır; ayrı ad, ayrı durum
 * demektir. Bu yüzden `POST /secrets/test` iki adla durur (Microsoft girişi
 * testi ve e-posta testi yan yana sonuç gösterir) ve gönderimi açıp kapatan
 * yazım `MAIL_SWITCH` adıyla gider (alanların "Kaydediliyor" durumunu tutmasın).
 *
 * Kurumsal SSO (OIDC / SAML 2.0) aynı kalıpta: ayarlar ve test
 * `/biltim/kurumsal/*`'dan, açma/kapama anahtarı `KURUMSAL_SWITCH` adıyla
 * (alanların durumunu tutmasın). Seçim yazımları (ortam, yöntem, kullanıcı tipi,
 * rol, IdP metadata) `KURUMSAL_CHOICE` (PUT) ve `KURUMSAL_CLEAR` (DELETE)
 * adlarıyla gider; böylece bir seçim yazılırken alanlar ve anahtarlar devre dışı
 * kalmaz. `KURUMSAL_IDP_METADATA` yapıştırılan SAML IdP metadata'sını okur,
 * hiçbir şey saklamaz; saklama `KURUMSAL_CHOICE` ile ayrıca yapılır.
 * `KURUMSAL_LOGOUT` çıkışta kurumsal oturumu IdP'de kapatmayı dener; çıkışı
 * hiçbir zaman başarısız yapmaz (`{ data: { idp: 'none' | 'done' | 'failed' } }`).
 */
export const INTEGRATION_ENDPOINTS = {
  BILTIM_SSO_STATUS: { method: 'GET', path: '/biltim/sso' },
  SECRETS_SLOTS: { method: 'GET', path: '/secrets/slots' },
  SECRET_SET: { method: 'PUT', path: '/secrets/:scope/:key' },
  SECRET_DELETE: { method: 'DELETE', path: '/secrets/:scope/:key' },
  SECRET_TEST: { method: 'POST', path: '/secrets/test' },
  MAIL_SEND_TEST: { method: 'POST', path: '/secrets/test' },
  MAIL_SWITCH: { method: 'PUT', path: '/secrets/:scope/:key' },
  KURUMSAL_SETTINGS: { method: 'GET', path: '/biltim/kurumsal/settings' },
  KURUMSAL_TEST: { method: 'POST', path: '/biltim/kurumsal/test' },
  KURUMSAL_SWITCH: { method: 'PUT', path: '/secrets/:scope/:key' },
  KURUMSAL_CHOICE: { method: 'PUT', path: '/secrets/:scope/:key' },
  KURUMSAL_CLEAR: { method: 'DELETE', path: '/secrets/:scope/:key' },
  KURUMSAL_IDP_METADATA: { method: 'POST', path: '/biltim/kurumsal/saml/idp-metadata' },
  KURUMSAL_LOGOUT: { method: 'POST', path: '/biltim/kurumsal/logout' },
} as const
