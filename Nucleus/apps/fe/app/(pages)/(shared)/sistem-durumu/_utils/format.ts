/* Presentation helpers, pure so they can be tested without a browser. */

export type Tone = 'ok' | 'warn' | 'bad' | 'neutral'

export const RING: Record<Tone, string> = {
  ok: 'border-emerald-300 dark:border-emerald-900/70',
  warn: 'border-amber-300 dark:border-amber-900/70',
  bad: 'border-rose-300 dark:border-rose-900/70',
  neutral: 'border-slate-200 dark:border-slate-800',
}

export const INK: Record<Tone, string> = {
  ok: 'text-emerald-700 dark:text-emerald-300',
  warn: 'text-amber-700 dark:text-amber-300',
  bad: 'text-rose-700 dark:text-rose-300',
  neutral: 'text-slate-900 dark:text-slate-100',
}

export const GRID = 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'

export function formatBytes(bytes: number | undefined | null): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes)) return '—'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit++
  }
  return `${value >= 10 || unit === 0 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`
}

export function formatUptime(seconds: number | undefined | null): string {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) return '—'
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (d > 0) return `${d} gün ${h} saat`
  if (h > 0) return `${h} saat ${m} dakika`
  if (m > 0) return `${m} dakika`
  return `${Math.floor(seconds)} saniye`
}

export function percent(value: number | undefined | null): string {
  return typeof value === 'number' && Number.isFinite(value) ? `%${value.toFixed(1)}` : '—'
}

export function amount(value: number | undefined | null, suffix = ''): string {
  return typeof value === 'number' && Number.isFinite(value) ? `${value}${suffix}` : '—'
}

/** A usage percentage becomes a colour: green, amber past 80, red past 90. */
export function usageTone(value: number | undefined | null): Tone {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 'neutral'
  if (value >= 90) return 'bad'
  if (value >= 80) return 'warn'
  return 'ok'
}

/** `bad` above the limit; a missing reading stays neutral instead of looking healthy. */
export function overTone(value: number | null, limit: number, tone: 'warn' | 'bad'): Tone {
  if (value === null) return 'neutral'
  return value > limit ? tone : 'ok'
}

export function checkTone(value: string | undefined): 'ok' | 'bad' | 'neutral' {
  if (!value) return 'neutral'
  return value.toLowerCase() === 'ok' ? 'ok' : 'bad'
}
