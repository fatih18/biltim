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
 */
export const INTEGRATION_ENDPOINTS = {
  BILTIM_SSO_STATUS: { method: 'GET', path: '/biltim/sso' },
  SECRETS_SLOTS: { method: 'GET', path: '/secrets/slots' },
  SECRET_SET: { method: 'PUT', path: '/secrets/:scope/:key' },
  SECRET_DELETE: { method: 'DELETE', path: '/secrets/:scope/:key' },
  SECRET_TEST: { method: 'POST', path: '/secrets/test' },
  MAIL_SEND_TEST: { method: 'POST', path: '/secrets/test' },
  MAIL_SWITCH: { method: 'PUT', path: '/secrets/:scope/:key' },
} as const
