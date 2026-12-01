/*
 * Rütbe kuralları: sunucunun kuralının aynısı (be-nucleus/src/routes/biltim.ts
 * `RANK`, `mayAssignRole`, `mayTarget`). İkisi ayrışırsa ekran ya çalışmayan
 * düğme gösterir ya da çalışanı gizler; değiştirirken ikisini birlikte değiştirin.
 *
 * godmin ve Merkez Ekip (anahtar kullanıcılar) aynı rütbede, Super Admin onların
 * altında. Adı burada geçmeyen roller (Müdür, Saha Sorumlusu, Denetçi) Super
 * Admin'in de altında. SİSTEM hesabı (kendi satırındaki `is_god` bayrağı) ayrıdır:
 * ona yalnız kendisi dokunabilir. `godmin` rolü elle verilmez ve alınmaz.
 */

export type Ranked = { isGod: boolean; isSystem: boolean; roles: string[] }

const ACCOUNT_RANK: Record<string, number> = {
  godmin: 3,
  'content manager core team': 3,
  'super admin': 1,
}
const KEY_USER_RANK = 3

function foldName(name: string | null | undefined): string {
  return (name ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
}

export function roleRank(name: string | null | undefined): number {
  return ACCOUNT_RANK[foldName(name)] ?? 0
}

export function highestRank(who: Ranked): number {
  if (who.isGod || who.isSystem) return KEY_USER_RANK
  return who.roles.reduce((max, role) => Math.max(max, roleRank(role)), 0)
}

/**
 * `godmin` rolü kimseye elle verilmez. Anahtar kullanıcı (isGod) diğer her rolü
 * verir; başkası kendi rolünü ya da altındakini verir.
 */
export function mayAssignRole(caller: Ranked, roleName: string | null | undefined): boolean {
  const name = foldName(roleName)
  if (name === 'godmin') return false
  if (caller.isGod) return true
  if (caller.roles.some((role) => foldName(role) === name)) return true
  return roleRank(name) < highestRank(caller)
}

/** Akranına evet, üstüne hayır; sistem hesabına yalnız sistem hesabı. */
export function mayTarget(caller: Ranked, target: Ranked): boolean {
  if (target.isSystem) return caller.isSystem
  if (caller.isGod) return true
  return highestRank(target) <= highestRank(caller)
}
