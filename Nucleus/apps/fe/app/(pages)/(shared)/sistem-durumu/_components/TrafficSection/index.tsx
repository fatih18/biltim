import { Activity, AlertTriangle, Timer } from 'lucide-react'
import { amount, GRID, overTone, percent } from '../../_utils/format'
import { type Json, num } from '../../_utils/json'
import { Section } from '../Section'
import { type Trend, TrendStat } from '../TrendStat'

export function TrafficSection({ snapshot, trend }: { snapshot: Json; trend: Trend }) {
  const errorRate = num(snapshot, 'application.errors.rate')
  const blocked = num(snapshot, 'application.rateLimits.blockedPerMinute')
  const total = (path: string) => `Açılıştan bu yana ${amount(num(snapshot, path))}`
  return (
    <Section
      title="Trafik"
      subtitle="Son bir dakikanın isteği, yanıt süresi ve reddedilenler. Oturum açmadan geri çevrilen ve olmayan adrese giden isteklerin çoğu sayılmaz; sağlık yoklamaları ve bu ekranın kendi okumaları sayılır."
    >
      <div className={GRID}>
        <TrendStat
          icon={<Activity size={14} />}
          label="Dakikada istek"
          value={amount(num(snapshot, 'application.requests.perMinute'))}
          hint={total('application.requests.total')}
          trend={trend}
          path="application.requests.perMinute"
        />
        <TrendStat
          icon={<Timer size={14} />}
          label="Yanıt süresi"
          value={amount(num(snapshot, 'application.responseTime.avg'), ' ms')}
          hint={`Ortalama · p95 ${amount(num(snapshot, 'application.responseTime.p95'), ' ms')}`}
          trend={trend}
          path="application.responseTime.avg"
        />
        <TrendStat
          icon={<AlertTriangle size={14} />}
          label="Sunucu hata oranı"
          value={percent(errorRate)}
          hint={`${total('application.errors.total')} sunucu hatası`}
          tone={overTone(errorRate, 0, 'bad')}
          trend={trend}
          path="application.errors.rate"
        />
        <TrendStat
          icon={<AlertTriangle size={14} />}
          label="Oran sınırına takılan"
          value={amount(blocked)}
          hint={`Son bir dakikada · ${total('application.rateLimits.blocked')}. Artıyorsa kullanıcılar giriş yapamıyor olabilir`}
          tone={overTone(blocked, 0, 'warn')}
          trend={trend}
          path="application.rateLimits.blockedPerMinute"
        />
      </div>
    </Section>
  )
}
