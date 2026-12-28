import type { Alert } from '../../_utils/records'
import { Section } from '../Section'

export function AlertsSection({ alerts }: { alerts: Alert[] }) {
  if (alerts.length === 0) return null
  return (
    <Section title="Açık uyarılar" subtitle="Eşiği aşan ölçümler.">
      <ul className="space-y-2">
        {alerts.map((alert) => (
          <li
            key={alert.key}
            className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200"
          >
            <span className="font-medium">{alert.title}</span>
            {alert.message ? ` — ${alert.message}` : null}
          </li>
        ))}
      </ul>
    </Section>
  )
}
