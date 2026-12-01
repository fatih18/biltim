/*
 * Tek rol adı ve açıklama kaynağı. Veritabanındaki rol adı bir TANIMLAYICIDIR
 * (kod, claim ve rütbe kuralları ona bakar); ekranda her zaman bu dosyadan
 * geçen Türkçe ad gösterilir. Önce `roles.alias` (doluysa), yoksa sabit tablo,
 * yoksa veritabanı adı.
 */

const ROLE_LABELS: Record<string, string> = {
  godmin: 'godmin',
  'super admin': 'Super Admin',
  'content manager core team': 'Merkez Ekip',
  manager: 'Müdür',
  'field manager': 'Saha Sorumlusu',
  auditor: 'Denetçi',
}

const ROLE_DESCRIPTIONS: Record<string, string> = {
  godmin: 'Sistem hesabı: her şey.',
  'super admin': 'Yönetici.',
  'content manager core team':
    'Anahtar kullanıcı: planlama, onay, düzeltme, kullanıcı ve ana veri yönetimi dahil tüm yetkiler.',
  manager: 'Denetim planlar ve her şeyi görür; onaylayamaz.',
  'field manager': 'Kendi lokasyonunun bulgularını görür ve sonrası fotoğrafıyla kapatır.',
  auditor: 'Kendi ekibinin denetimlerini yapar, bulgu ekler; bulgu değiştiremez.',
}

type RoleLike = { name?: string | null; alias?: string | null }

function key(name: string | null | undefined): string {
  return (name ?? '').trim().toLowerCase()
}

function clean(value: string | null | undefined): string {
  return (value ?? '').trim()
}

/** Ekranda görünecek rol adı. */
export function roleLabel(role: RoleLike): string {
  const alias = clean(role.alias)
  if (alias) {
    return alias
  }
  return ROLE_LABELS[key(role.name)] ?? clean(role.name)
}

/** Sistem rolleri için sabit Türkçe açıklama; bilinmeyen rolde `fallback`. */
export function roleDescription(role: RoleLike, fallback: string | null = null): string | null {
  return ROLE_DESCRIPTIONS[key(role.name)] ?? fallback
}

/** Rol rozeti: sistem rolü mü, yönetici tarafından eklenmiş mi. */
export function roleKindLabel(isSystem: boolean): string {
  return isSystem ? 'Sistem Rolü' : 'Ek Rol'
}
