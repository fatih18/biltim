import { AlertTriangle, Database, MemoryStick, Timer } from 'lucide-react'
import { amount, formatBytes, GRID, overTone } from '../../_utils/format'
import { type Json, num } from '../../_utils/json'
import { Section } from '../Section'
import { Stat } from '../Stat'
import { type Trend, TrendStat } from '../TrendStat'

export function DatabaseSection({ snapshot, trend }: { snapshot: Json; trend: Trend }) {
  const count = (path: string) => amount(num(snapshot, path))
  const slow = num(snapshot, 'database.queries.slowQueries')
  return (
    <Section title="Veritabanı" subtitle="Bağlantı havuzu ve işlem süreleri.">
      <div className={GRID}>
        <TrendStat
          icon={<Database size={14} />}
          label="Aktif bağlantı"
          value={count('database.connections.active')}
          hint={`${count('database.connections.idle')} boşta · ${count('database.connections.total')} toplam`}
          trend={trend}
          path="database.connections.active"
        />
        <TrendStat
          icon={<Timer size={14} />}
          label="İşlem başına süre"
          value={amount(num(snapshot, 'database.queries.avgTime'), ' ms')}
          hint="Son ölçüm aralığının ortalaması"
          trend={trend}
          path="database.queries.avgTime"
        />
        <Stat
          icon={<AlertTriangle size={14} />}
          label="Şu an uzun süren sorgu"
          value={amount(slow)}
          hint="100 ms üstü, ölçüm anında"
          tone={overTone(slow, 0, 'warn')}
        />
        <Stat
          icon={<MemoryStick size={14} />}
          label="Redis belleği"
          value={formatBytes(num(snapshot, 'redis.memory.used'))}
          hint={`${count('redis.connections.connected')} bağlantı`}
        />
      </div>
    </Section>
  )
}
