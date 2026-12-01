/**
 * Endpoint tanımları — tek kaynak backend'in config.json'u.
 *
 * Eskiden bu liste `@monorepo/db-entities/schemas` taranarak üretiliyordu; artık
 * backend'in kendi config'inden geliyor, yani bir tablo eklemek/çıkarmak için
 * frontend'de değişecek hiçbir şey yok. Anahtar adları eski üreticiyle aynı
 * kaldığı için (GET_FIVE_S_FINDINGS, ADD_BOARD_MEETING_DECISION …) çağrı
 * yerlerine dokunulmadı.
 */
import {
  generateAllEndpoints,
  generateSystemTableEndpoints,
} from 'nucleus-core-ts/client'
import type { BaseErrorResponse, EndpointDefinition } from 'nucleus-core-ts/client'

/**
 * The shape THIS app's screens actually receive, which is not the shape nucleus
 * declares.
 *
 * `UseNucleusApi` translates every response before a screen sees it: the extra
 * `{success, data}` wrapper is unwrapped, `{items, meta}` is republished as
 * `{data, pagination}` with the old field names, `/auth/me` is flattened, and
 * snake_case twins are added to every key. So the success value handed to
 * `onAfterHandle` is a translated record, and typing it as nucleus's own
 * `_success` describes a body no screen ever sees.
 *
 * 0.10 made that visible. `EndpointDefinition`'s success parameter now defaults
 * to a strict type instead of a loose one, and `onAfterHandle` is a function
 * PROPERTY, so under strictFunctionTypes its parameter is contravariant: a
 * screen writing `onAfterHandle: (row: {id?: string} | null) => …` stopped
 * being assignable. That produced 79 errors across 17 screens, none of which
 * was a real defect — every one was the compiler correctly reporting that the
 * declared type and the delivered value are different things.
 *
 * The success type is therefore deliberately open HERE, at the one seam that
 * does the translating, rather than papered over 79 times. The error type stays
 * declared, because that one IS accurate: refusals come through untranslated.
 */
// biome-ignore lint/suspicious/noExplicitAny: see above — the translated body is per-screen
type TranslatedEndpoint = EndpointDefinition<any, any, BaseErrorResponse>
import nucleusConfig from '../../../be-nucleus/config.json'
import { DEMO_SIGN_IN_ENDPOINTS } from './demoSignInEndpoints'
import { INTEGRATION_ENDPOINTS } from './integrationEndpoints'

// biome-ignore lint/suspicious/noExplicitAny: config.json is a plain JSON import
const generated = generateAllEndpoints(nucleusConfig as any) as Record<string, TranslatedEndpoint>
const systemTables = generateSystemTableEndpoints() as Record<string, TranslatedEndpoint>

/**
 * Üreticinin kapsamadığı rotalar. Üçe ayrılıyor:
 *
 * 1. Framework'te VAR ama endpoint üreticisine dahil olmayanlar (`/auth/me`,
 *    bildirim CRUD'u).
 * 2. Bu projeye özel elle yazılmış rotalar (rapor toplamları, Excel).
 * 3. Eski isimleriyle çağrılmaya devam eden takma adlar (`LOGIN_V2`), böylece
 *    26 ekranda çağrı satırı değişmedi.
 *
 * Yollar backend'in canlı /docs çıktısıyla doğrulandı; uydurma yol yok.
 */
const custom = {
  /*
   * 2 — işletim/izleme.
   *
   * nucleus ships these; they answered 404 here only because config.json
   * declared no `monitoring` key and each group sits behind an `enabled` gate.
   * /health/ready is the one route that reports live database and Redis
   * reachability — /health only says the process is up.
   */
  GET_HEALTH_READY: { method: 'GET', path: '/health/ready' },
  GET_MONITORING_SNAPSHOT: { method: 'GET', path: '/monitoring/snapshot' },
  GET_MONITORING_HISTORY: { method: 'GET', path: '/monitoring/history' },
  GET_MONITORING_ALERTS: { method: 'GET', path: '/monitoring/alerts' },
  GET_SERVER_LOGS: { method: 'GET', path: '/monitoring/server-logs' },

  // 1 + 3 — kimlik
  GET_ME: { method: 'GET', path: '/auth/me' },
  GET_ME_V2: { method: 'GET', path: '/auth/me' },
  LOGIN_V2: { method: 'POST', path: '/auth/login' },
  LOGOUT_V2: { method: 'POST', path: '/auth/logout' },
  REGISTER_V2: { method: 'POST', path: '/auth/register' },
  REFRESH_V2: { method: 'POST', path: '/auth/refresh' },

  /*
   * 1 — şifre ve hesap kilidi.
   *
   * Üçü de nucleus'ta VAR ve kurulu sürümde mount ediliyor; buradan
   * çağrılmadıkları için yoklar sanılıyordu. Kilidi açmanın tek dürüst yolu
   * `unlock-user`: `users` tablosunu PATCH'leyip `is_locked: false` yazmak
   * jenerik uçta 200 döner ve HİÇBİR ŞEY değiştirmez — o kolonlar jenerik
   * yazmaya kapalı. Ayrıca kilidi açmak sayacı sıfırlamayı da gerektiriyor;
   * `unlock-user` üçünü birlikte temizliyor.
   *
   * `set-user-password` ve `unlock-user` godmin kapısının arkasında, ama kapı
   * `is_god` kolonunu VEYA godmin ROLÜNÜ kabul ediyor — yani godmin hesabını
   * paylaşmadan bir yöneticiye rol vermek yeterli.
   */
  CHANGE_MY_PASSWORD: { method: 'POST', path: '/auth/password-change' },
  ADMIN_SET_USER_PASSWORD: { method: 'POST', path: '/auth/admin/set-user-password' },
  ADMIN_UNLOCK_USER: { method: 'POST', path: '/auth/admin/unlock-user' },

  // 1 — bildirimler
  GET_NOTIFICATIONS: { method: 'GET', path: '/notifications/' },
  /*
   * Bildirim modülünün kendi uçları (#33). Yalnız arayanın kendi
   * bildirimlerine dokunuyor ve yetki istemiyor. Önceden okundu işareti
   * jenerik tablo ucuna (PATCH /notifications/:id) gidiyordu: denetçi ve saha
   * sorumlusunda o yetki yok, istek 403 alıyor ve sessizce düşüyordu — zildeki
   * sayı hiç azalmıyordu. Sayaç da okunmuşları ayırt etmiyordu.
   */
  NOTIFICATION_MARK_SEEN: { method: 'POST', path: '/notifications/:notification_id/seen' },
  NOTIFICATION_MARK_ALL_SEEN: { method: 'POST', path: '/notifications/seen-all' },
  NOTIFICATION_UNSEEN_COUNT: { method: 'GET', path: '/notifications/unseen-count' },

  // 1 — doğrulama akışı tabloları (nucleus bunları jenerik CRUD olarak sunuyor)
  GET_VERIFICATION_STEPS: { method: 'GET', path: '/verificationSteps/' },
  ADD_VERIFICATION_STEP: { method: 'POST', path: '/verificationSteps/' },
  DELETE_VERIFICATION_STEP: { method: 'DELETE', path: '/verificationSteps/:id' },
  GET_VERIFICATION_REQUIREMENTS: { method: 'GET', path: '/verificationRequirements/' },
  ADD_VERIFICATION_REQUIREMENT: { method: 'POST', path: '/verificationRequirements/' },
  DELETE_VERIFICATION_REQUIREMENT: { method: 'DELETE', path: '/verificationRequirements/:id' },
  GET_VERIFICATION_NOTIFICATION_RULES: { method: 'GET', path: '/verificationNotificationRules/' },
  ADD_VERIFICATION_NOTIFICATION_RULE: { method: 'POST', path: '/verificationNotificationRules/' },
  DELETE_VERIFICATION_NOTIFICATION_RULE: {
    method: 'DELETE',
    path: '/verificationNotificationRules/:id',
  },
  GET_VERIFICATION_NOTIFICATION_RECIPIENTS: {
    method: 'GET',
    path: '/verificationNotificationRecipients/',
  },
  ADD_VERIFICATION_NOTIFICATION_RECIPIENT: {
    method: 'POST',
    path: '/verificationNotificationRecipients/',
  },
  DELETE_VERIFICATION_NOTIFICATION_RECIPIENT: {
    method: 'DELETE',
    path: '/verificationNotificationRecipients/:id',
  },

  // 2 — bu projeye özel
  GET_REPORTS_DASHBOARD: { method: 'GET', path: '/reports/dashboard' },
  /*
   * Bulgular sayfasının Excel düğmesi (R48): aynı parametrelerle dosyada kaç
   * bulgu olacağını sayar, böylece "12 açık ve devam eden bulgu indirilecek" indirmeden önce
   * söylenir. Parametreler `/reports/findings.xlsx` ile aynıdır.
   */
  GET_REPORTS_FINDINGS_COUNT: { method: 'GET', path: '/reports/findings-count' },
  /*
   * Kişinin ekipleri ve sorumlu olduğu lokasyonlar. Ana sayfa ve bulgular
   * listesi, bir saha sorumlusuna yalnız kendi satırlarını SUNUCUDAN istemek
   * için bunu okuyor (sekme sayıları satırlarla aynı olsun diye).
   */
  BILTIM_MY_SCOPE: { method: 'GET', path: '/biltim/me/scope' },
  /*
   * Merkez Ekip'in kullanıcı yönetimi. nucleus'un aynı işi yapan uçları
   * yalnız godmin'e açık; bunlar Merkez Ekip, Super Admin ve godmin'e.
   */
  BILTIM_CREATE_USER: { method: 'POST', path: '/biltim/users' },
  BILTIM_DELETE_USER: { method: 'POST', path: '/biltim/users/delete' },
  BILTIM_LOCK_USER: { method: 'POST', path: '/biltim/users/lock' },
  BILTIM_UNLOCK_USER: { method: 'POST', path: '/biltim/users/unlock' },
  BILTIM_SET_USER_PASSWORD: { method: 'POST', path: '/biltim/users/password' },
  // Verilebilecek roller ve bu kişinin değiştiremeyeceği hesaplar (Merkez Ekip de okuyabilir).
  BILTIM_USER_RANKS: { method: 'GET', path: '/biltim/users/ranks' },
  /*
   * Bir hesabın rolleri ve rol ata/kaldır. Jenerik /userRoles yazımı yalnız
   * godmin'e açık olduğu için Merkez Ekip mevcut kullanıcının rolünü
   * değiştiremiyordu.
   */
  BILTIM_USER_ROLES: { method: 'GET', path: '/biltim/users/roles' },
  BILTIM_SET_USER_ROLE: { method: 'POST', path: '/biltim/users/roles' },
  /*
   * Merkez Ekip, onay bekleyen bir denetimi sebebiyle ekibine düzeltme için
   * geri gönderir (R30). Gövde `{ reason }` (5-500 karakter); yalnız admin.
   * Jenerik uçtan status `rejected` yazmak reddedilir, çünkü sebep ve ekip
   * bildirimi bu uçta birlikte yazılıyor.
   */
  REJECT_PLAN: { method: 'POST', path: '/biltim/plans/:plan_id/reject' },
  /*
   * Plan e-postalarının (R70, R63) durumu: sağlayıcı kurulu mu, gönderen adres,
   * bekleyen, vazgeçilen ve süresi geçen plan sayıları. Yalnız okuma; Merkez
   * Ekip, Super Admin ve godmin. Ekranları: Ana Veri Yönetimi'nin başlığı
   * altındaki `MailStatusLine` ve Entegrasyonlar'ın e-posta bölümü (açık
   * sağlayıcı, `activeProvider`).
   */
  BILTIM_MAIL_STATUS: { method: 'GET', path: '/biltim/mail/status' },
  ...INTEGRATION_ENDPOINTS,
  ...DEMO_SIGN_IN_ENDPOINTS,
} as unknown as Record<string, TranslatedEndpoint>

export const NucleusEndpoints = { ...systemTables, ...generated, ...custom }

export type NucleusEndpointKey = keyof typeof NucleusEndpoints & string

/** Eski `Endpoints` sabitiyle aynı şekli koruyan ad→ad haritası. */
export const Endpoints = Object.fromEntries(
  Object.keys(NucleusEndpoints).map((k) => [k, k])
) as Record<NucleusEndpointKey, NucleusEndpointKey>
