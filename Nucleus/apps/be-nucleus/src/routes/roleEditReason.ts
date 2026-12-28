import { type Ranked, isKeyUserRole, mayAssignRole, mayTarget } from './accountRails'

/**
 * Why a role cannot be changed, for the "Rolleri Yönet" window (Notlar 15.12,
 * satır 34: "Merkez Ekip rolüne Özge Neccar da eklenmeli. Şu an eklenemiyor.").
 * The window only said "kendi hesabınız ya da sizden üst yetkideki bir hesap",
 * which does not tell which of the two it is or who can do it instead.
 */

export const OWN_ACCOUNT_REASON =
  'Bu sizin kendi hesabınız; kimse kendi rolünü değiştiremez. Merkez Ekip rolündeki başka bir kişi kendi hesabıyla girip bu ekrandan rolü verebilir.'
export const SYSTEM_ACCOUNT_REASON =
  'Bu, uygulamanın sistem hesabı. Bütün yetkilere zaten sahiptir; rolleri değiştirilmez.'
export const HIGHER_ACCOUNT_REASON =
  'Bu hesap Merkez Ekip yetkisinde; rollerini yalnız Merkez Ekip rolündeki bir kişi değiştirebilir.'
export const KEY_ROLE_REASON =
  'Merkez Ekip rolünü yalnız Merkez Ekip rolündeki bir kişi verebilir. Hesabınız bu rolde değil.'
export const ROLE_REASON = 'Bu rolü verme ya da alma yetkiniz yok.'

/** Why the whole account is closed to this caller; null when it is open. */
export function accountReason(caller: Ranked, target: Ranked, isSelf: boolean): string | null {
  // The system account first: signed in with it, "ask somebody else" would be wrong, nobody can.
  if (target.isSystem) return SYSTEM_ACCOUNT_REASON
  if (isSelf) return OWN_ACCOUNT_REASON
  return mayTarget(caller, target) ? null : HIGHER_ACCOUNT_REASON
}

/** Why this one role is closed to the caller on an account they may change; null when it is open. */
export function roleReason(caller: Ranked, roleName: string): string | null {
  if (mayAssignRole(caller, roleName)) return null
  return isKeyUserRole(roleName) ? KEY_ROLE_REASON : ROLE_REASON
}
