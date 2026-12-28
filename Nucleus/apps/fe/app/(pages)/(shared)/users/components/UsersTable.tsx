import type { ListReturn } from '@monorepo/db-entities/schemas/default/user'
import { ScrollableTable } from '@/app/_components/Global/ScrollableTable'
import {
  AlertCircle,
  CheckCircle2,
  Info,
  KeyRound,
  Lock,
  LockOpen,
  MailCheck,
  ShieldBan,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react'

interface UsersTableProps {
  users: ListReturn | undefined
  onSelectDetails: (userId: string) => void
  onValidateEmail: (userId: string) => void
  onDelete: (userId: string) => void
  onUnlock: (userId: string) => void
  onLock: (userId: string) => void
  onSetPassword: (userId: string) => void
  unlockingUserId: string | null
  lockingUserId: string | null
  /*
   * Hesap düğmeleri (kilit, şifre, sil) yalnız hesap yönetebilene: Merkez Ekip,
   * Super Admin ve godmin. Uçları Biltim'in kendi uçları; yetki orada da aynı.
   */
  showGodminActions: boolean
  /*
   * Bu satırın hesabına dokunulabilir mi: sunucu, çağırandan üst rütbedeki
   * hesabı (Merkez Ekip için Super Admin ve godmin) reddediyor. Verilmezse
   * her satır `showGodminActions`'a uyar.
   */
  canManageUser?: (userId: string) => boolean
}

export function UsersTable({
  users,
  onSelectDetails,
  onValidateEmail,
  onDelete,
  onUnlock,
  onLock,
  onSetPassword,
  unlockingUserId,
  lockingUserId,
  showGodminActions,
  canManageUser,
}: UsersTableProps) {
  if (!users) {
    return (
      <div className="bg-white relative overflow-hidden rounded-2xl border border-slate-300 dark:border-white/10 dark:bg-gradient-to-br dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 text-slate-900 dark:text-white shadow-2xl">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute inset-0 bg-grid-pattern" />
        </div>

        <div className="relative flex items-center justify-center gap-3 py-12 text-slate-800 dark:text-slate-200">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-emerald-400 border-t-transparent" />
          Kullanıcılar yükleniyor...
        </div>
      </div>
    )
  }

  if (users.data.length === 0) {
    return (
      <div className="bg-white relative overflow-hidden rounded-2xl border border-slate-300 dark:border-white/10 dark:bg-gradient-to-br dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 text-slate-900 dark:text-white shadow-2xl">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute inset-0 bg-grid-pattern" />
        </div>

        <div className="relative py-12 text-center">
          <AlertCircle className="mx-auto mb-4 text-slate-500 dark:text-slate-400" size={48} />
          <h3 className="mb-2 text-lg font-semibold text-slate-900 dark:text-white">Kullanıcı bulunamadı</h3>
          <p className="text-slate-700 dark:text-slate-300">Arama kriterlerini veya filtreleri düzenleyip tekrar deneyin.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white relative overflow-hidden rounded-2xl border border-slate-300 dark:border-white/10 dark:bg-gradient-to-br dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 text-slate-900 dark:text-white shadow-2xl">
      <div className="absolute inset-0 opacity-10">
        <div className="absolute inset-0 bg-grid-pattern" />
      </div>

      <ScrollableTable className="relative">
        <table className="w-full">
          <thead className="border-b border-slate-300 dark:border-white/10 bg-slate-100 dark:bg-white/5">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Kullanıcı
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                E-posta
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Doğrulama
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Erişim
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Son Giriş
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                İşlemler
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-white/10">
            {users.data.map((user) => {
              const lastLogin = user.last_login_at
                ? new Date(user.last_login_at).toLocaleString('tr-TR', {
                  year: 'numeric',
                  month: '2-digit',
                  day: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit',
                })
                : '—'

              const verificationBadge = user.verified_at ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400 dark:border-emerald-400/40 bg-emerald-100 dark:bg-emerald-500/10 px-2 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 size={14} /> Doğrulandı
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-400 dark:border-amber-400/40 bg-amber-100 dark:bg-amber-500/10 px-2 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
                  <MailCheck size={14} /> Bekliyor
                </span>
              )

              const accessBadge = user.is_locked ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-rose-400 dark:border-rose-400/40 bg-rose-100 dark:bg-rose-500/10 px-2 py-1 text-xs font-semibold text-rose-700 dark:text-rose-300">
                  <ShieldBan size={14} /> Kilitli
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400 dark:border-emerald-400/40 bg-emerald-100 dark:bg-emerald-500/10 px-2 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  <ShieldCheck size={14} /> Aktif
                </span>
              )

              const showAccountActions = showGodminActions && (canManageUser?.(user.id) ?? true)

              return (
                <tr key={user.id} className="transition-colors hover:bg-slate-100 hover:dark:bg-white/5">
                  <td className="px-4 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-200 dark:bg-white/10 text-emerald-700 dark:text-emerald-300">
                        <User size={18} />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-white">
                          {user.profile?.first_name || '—'} {user.profile?.last_name || ''}
                        </div>
                        {/*
                          The full 36-character id under the name, in a
                          whitespace-nowrap cell, forced this column to 405px
                          and pushed the İşlemler buttons 189px off-screen.
                          Same treatment the logs table already uses: clip with
                          an ellipsis, keep the whole value in the tooltip.
                        */}
                        <div
                          className="max-w-[7.5rem] truncate text-xs text-slate-600 dark:text-slate-400"
                          title={user.id}
                        >
                          {user.id}
                        </div>
                      </div>
                    </div>
                  </td>

                  <td className="px-4 py-4 whitespace-nowrap text-sm text-slate-900 dark:text-slate-100">
                    {user.email}
                  </td>

                  <td className="px-4 py-4 whitespace-nowrap text-sm">{verificationBadge}</td>

                  <td className="px-4 py-4 whitespace-nowrap text-sm">{accessBadge}</td>

                  <td className="px-4 py-4 whitespace-nowrap text-sm text-slate-700 dark:text-slate-300">
                    {lastLogin}
                  </td>

                  <td className="whitespace-nowrap px-4 py-4 text-sm">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold md:min-h-6 text-slate-800 dark:text-slate-200 hover:text-slate-900 hover:dark:text-white transition-colors"
                        onClick={() => onSelectDetails(user.id)}
                      >
                        <Info size={14} aria-hidden="true" /> Detay
                      </button>

                      {!user.verified_at ? (
                        <button
                          type="button"
                          className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold md:min-h-6 text-emerald-700 dark:text-emerald-300 hover:text-emerald-700 hover:dark:text-emerald-200 transition-colors"
                          onClick={() => onValidateEmail(user.id)}
                        >
                          <MailCheck size={14} aria-hidden="true" /> E-postasını Doğrula
                        </button>
                      ) : null}

                      {/*
                        Kilidi açan buton yalnızca kilitli satırda çıkıyor: her
                        satırda duran bir "Kilidi Aç" düğmesi, kilitlinin hangisi
                        olduğunu tabloda aramak demekti.
                      */}
                      {showAccountActions && user.is_locked ? (
                        <button
                          type="button"
                          disabled={unlockingUserId === user.id}
                          className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold md:min-h-6 text-amber-700 dark:text-amber-300 hover:text-amber-800 hover:dark:text-amber-200 transition-colors disabled:cursor-not-allowed disabled:opacity-60"
                          onClick={() => onUnlock(user.id)}
                        >
                          <LockOpen size={14} aria-hidden="true" />{' '}
                          {unlockingUserId === user.id ? 'Açılıyor…' : 'Kilidi Aç'}
                        </button>
                      ) : null}

                      {/*
                        Silinemeyen (onay akışında yer almış) ya da ayrılan birini
                        sistemden çıkarmanın yolu: hesabı kilitlemek girişi
                        kapatır ve açık oturumlarını sonlandırır; geçmiş kayıtlar
                        yerinde kalır. "Kilidi Aç" ile geri alınır.
                      */}
                      {showAccountActions && !user.is_locked ? (
                        <button
                          type="button"
                          disabled={lockingUserId === user.id}
                          className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold md:min-h-6 text-slate-700 dark:text-slate-300 hover:text-slate-900 hover:dark:text-slate-100 transition-colors disabled:cursor-not-allowed disabled:opacity-60"
                          onClick={() => onLock(user.id)}
                        >
                          <Lock size={14} aria-hidden="true" />{' '}
                          {lockingUserId === user.id ? 'Kilitleniyor…' : 'Kilitle'}
                        </button>
                      ) : null}

                      {showAccountActions ? (
                        <button
                          type="button"
                          className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold md:min-h-6 text-sky-700 dark:text-sky-300 hover:text-sky-800 hover:dark:text-sky-200 transition-colors"
                          onClick={() => onSetPassword(user.id)}
                        >
                          <KeyRound size={14} aria-hidden="true" /> Şifre Sıfırla
                        </button>
                      ) : null}

                      {/* Kalıcı silme: hesap yönetebilene. */}
                      {showAccountActions ? (
                        <button
                          type="button"
                          className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold md:min-h-6 text-rose-700 dark:text-rose-300 hover:text-rose-700 hover:dark:text-rose-200 transition-colors"
                          onClick={() => onDelete(user.id)}
                        >
                          <Trash2 size={14} aria-hidden="true" /> Sil
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </ScrollableTable>
    </div>
  )
}
