/*
 * Geliştirme ve ekran testi için demo girişi (nucleus `authentication.demoSignIn`).
 * Uç yalnız arka ucun ortamında DEMO_SIGN_IN_SECRET varsa vardır (canlıda yok,
 * 404); yalnız @demo.test hesaplarını açar. Bkz. be-nucleus/src/auth/demoSignIn.ts.
 */
export const DEMO_SIGN_IN_ENDPOINTS = {
  DEMO_SIGN_IN: { method: 'POST', path: '/auth/demo-sign-in' },
} as const
