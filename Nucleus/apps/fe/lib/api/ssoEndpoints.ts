/*
 * Microsoft ile giriş (Entra ID) uçları; endpoints.nucleus.ts'in `custom`
 * bloğuna katılır.
 *
 * `/biltim/sso` oturumsuz okunur ve yalnız "giriş düğmesi gösterilsin mi" der
 * (be-nucleus/src/sso/status.ts). `/secrets/*` nucleus'un şifreli kimlik
 * bilgisi deposu, yalnız godmin'e açık; değerler hiçbir zaman geri okunmaz,
 * yalnız maskeli önizleme döner. Yol parametreleri (`:scope`, `:key`)
 * payload'daki aynı adlı alanlardan doldurulur.
 */
export const SSO_ENDPOINTS = {
  BILTIM_SSO_STATUS: { method: 'GET', path: '/biltim/sso' },
  SECRETS_SLOTS: { method: 'GET', path: '/secrets/slots' },
  SECRET_SET: { method: 'PUT', path: '/secrets/:scope/:key' },
  SECRET_DELETE: { method: 'DELETE', path: '/secrets/:scope/:key' },
  SECRET_TEST: { method: 'POST', path: '/secrets/test' },
} as const
