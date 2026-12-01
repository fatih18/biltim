/*
 * Tek rol adı ve açıklama kaynağı. Veritabanındaki rol adı bir TANIMLAYICIDIR
 * (kod, claim ve rütbe kuralları ona bakar); ekranda her zaman bu dosyadan
 * geçen Türkçe ad gösterilir. Önce `roles.alias` (doluysa), yoksa sabit tablo,
 * yoksa veritabanı adı.
 */

const ROLE_LABELS: Record<string, string> = {
  godmin: 'godmin',
  'super admin': 'Süper Yönetici',
  'content manager core team': 'Merkez Ekip',
  manager: 'Müdür',
  'field manager': 'Saha Sorumlusu',
  auditor: 'Denetçi',
}

const ROLE_DESCRIPTIONS: Record<string, string> = {
  godmin: 'Sistem hesabı: silinemez ve kilitlenemez. Yetkileri Merkez Ekip ile aynıdır; elle verilmez.',
  'super admin':
    'Yönetici: onaylar, düzeltir ve alt rollerdeki kullanıcıları yönetir; Merkez Ekip hesaplarına dokunamaz.',
  'content manager core team':
    'Anahtar kullanıcı: tüm yetkilere sahiptir. Kullanıcıları ve rolleri, entegrasyonları, sistem ekranlarını ve ana verileri yönetir; denetimleri planlar, onaylar ve düzeltir.',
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

/**
 * Yalnız bilinen altı sistem rolü sabit haritadan açıklama alır; haritada
 * olmayan rol, veritabanı açıklaması (`fallback`) doluysa onu gösterir.
 */
export function roleDescription(role: RoleLike, fallback: string | null = null): string | null {
  const fixed = ROLE_DESCRIPTIONS[key(role.name)]
  if (fixed) {
    return fixed
  }
  const stored = clean(fallback)
  return stored || null
}

/** Rol rozeti: sistem rolü mü, yönetici tarafından eklenmiş mi. */
export function roleKindLabel(isSystem: boolean): string {
  return isSystem ? 'Sistem Rolü' : 'Ek Rol'
}
