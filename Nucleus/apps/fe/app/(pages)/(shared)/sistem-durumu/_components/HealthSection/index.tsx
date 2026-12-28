import { Database, ServerCog, Timer, Zap } from 'lucide-react'
import { checkTone, formatUptime, GRID, percent } from '../../_utils/format'
import { type Json, num, text } from '../../_utils/json'
import type { Reading } from '../../_utils/reading'
import { Section } from '../Section'
import { Stat } from '../Stat'

/** A 503 is an answer too: it says "not ready" and which check failed. */
function serviceText(readiness: Reading): string {
  if (readiness.problem === null) return text(readiness.body, 'status') === 'ready' ? 'Hizmet veriyor' : 'Hizmet veremiyor'
  if (readiness.code === 503) return 'Hizmet veremiyor'
  return readiness.problem === 'timeout' ? 'Yanıt yok' : 'Okunamadı'
}

const checkText = (value: string): string => (value === '' ? '—' : value === 'ok' ? 'Bağlı' : 'Bağlanamıyor')

type Props = { readiness: Reading; latencyMs: number | null; snapshot: Json }

export function HealthSection({ readiness, latencyMs, snapshot }: Props) {
  const service = serviceText(readiness)
  const database = text(readiness.body, 'checks.database')
  const redis = text(readiness.body, 'checks.redis')
  const hitRate = num(snapshot, 'redis.hitRate')
  return (
    <Section title="Servis sağlığı" subtitle="Uygulamanın istek karşılayabilir durumda olup olmadığı — süreç ayakta demek yetmez.">
      <div className={GRID}>
        <Stat
          icon={<ServerCog size={14} />}
          label="Uygulama"
          value={service}
          hint={latencyMs === null ? undefined : `Yoklama ${latencyMs} ms`}
          tone={service === 'Hizmet veriyor' ? 'ok' : 'bad'}
        />
        <Stat icon={<Database size={14} />} label="Veritabanı" value={checkText(database)} tone={checkTone(database)} />
        <Stat
          icon={<Zap size={14} />}
          label="Redis"
          value={checkText(redis)}
          hint={hitRate === null ? undefined : `Önbellek isabeti ${percent(hitRate)}`}
          tone={checkTone(redis)}
        />
        <Stat
          icon={<Timer size={14} />}
          label="Çalışma süresi"
          value={formatUptime(num(snapshot, 'system.process.uptime'))}
          hint="Son yeniden başlatmadan bu yana"
        />
      </div>
    </Section>
  )
}
