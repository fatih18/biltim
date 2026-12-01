import type { SlotSource } from "./secretSlots";

/*
 * Words every field of the Entegrasyonlar screen shares: where the value in use
 * comes from, and when the stored one last changed. The screen is Turkish like
 * every other screen of this product.
 */

export type FieldText = { label: string; hint: string; placeholder: string };

export const SOURCE_TEXT: Record<SlotSource, string> = {
  db: "Bu ekrandan kaydedildi",
  env: "Sunucu ortam değişkeninden",
  literal: "Varsayılan değer",
  missing: "Girilmedi",
};

const dateFormat = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short" });

/** "Son değişiklik: 1 Ara 2026 14:05 (3. sürüm)", or empty when nothing is stored. */
export function changedText(rotatedAt: string, version: number): string {
  if (version <= 0) return "";
  const when = rotatedAt && !Number.isNaN(Date.parse(rotatedAt)) ? dateFormat.format(new Date(rotatedAt)) : "";
  return when ? `Son değişiklik: ${when} (${version}. sürüm)` : `${version}. sürüm`;
}
