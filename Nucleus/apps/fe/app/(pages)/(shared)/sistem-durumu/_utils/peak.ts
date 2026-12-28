import { type Json, num, text } from './json'

/*
 * The busiest minute this install has ever carried, as the server stored it.
 * The hour of history only knows the last hour; the stored peak outlives it.
 * The numbers of that moment arrive as strings in `context`.
 */

export type Peak = {
  requestsPerMinute: number
  at: number | null
  cpu: number | null
  responseTime: number | null
  errorRate: number | null
}

function fromText(value: string): number | null {
  const parsed = value === '' ? Number.NaN : Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

export function storedPeak(snapshot: Json): Peak | null {
  // The key itself has a dot, so it cannot be part of a path.
  const peaks = snapshot && typeof snapshot === 'object' && !Array.isArray(snapshot) ? snapshot.peaks : null
  const entry = peaks && typeof peaks === 'object' && !Array.isArray(peaks) ? peaks['requests.perMinute'] : null
  const value = num(entry, 'value')
  if (value === null || value <= 0) return null
  return {
    requestsPerMinute: value,
    at: num(entry, 'at'),
    cpu: fromText(text(entry, 'context.cpu')),
    responseTime: fromText(text(entry, 'context.p95')),
    errorRate: fromText(text(entry, 'context.errorRate')),
  }
}
