/**
 * A day from a report's query string. Only a real YYYY-MM-DD reaches SQL;
 * anything else becomes "no filter". The shape alone let 2019-02-30 through,
 * which Postgres refuses with a 500, so the day must survive a round trip.
 */
export function parseDate(value: string | null | undefined): string | null {
  const s = String(value ?? '').trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || s.startsWith('0000')) return null
  const day = new Date(`${s}T00:00:00Z`)
  return !Number.isNaN(day.getTime()) && day.toISOString().startsWith(s) ? s : null
}
