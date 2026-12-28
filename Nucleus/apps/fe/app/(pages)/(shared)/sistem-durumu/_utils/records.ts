import { type Json, list, num, text } from './json'

export type Alert = { key: string; title: string; message: string }

export function alertsOf(body: Json): Alert[] {
  return list(body, 'alerts').map((alert, index) => ({
    key: text(alert, 'id') || `${text(alert, 'type')}-${index}`,
    title: text(alert, 'metric') || 'Uyarı',
    message: text(alert, 'message'),
  }))
}

export type LogRecord = { key: string; at: string; level: string; message: string }

/*
 * Keys come from the record itself, not from its position: a refresh that adds
 * lines then leaves the rows already on screen in place, so the reader's scroll
 * position holds.
 */
export function logsOf(body: Json, limit: number): LogRecord[] {
  const seen = new Map<string, number>()
  return list(body, 'records')
    .slice(0, limit)
    .map((record) => {
      const at = text(record, 'timestamp') || String(num(record, 'timestamp') ?? '')
      const level = text(record, 'level')
      const message = text(record, 'message')
      const base = `${at}|${level}|${message}`
      const times = seen.get(base) ?? 0
      seen.set(base, times + 1)
      return { key: `${base}|${times}`, at, level, message }
    })
}
