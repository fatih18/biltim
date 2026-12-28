import { Activity, ServerCog } from 'lucide-react'
import { counts, type Json } from '../../_utils/json'
import { durumGruplari, paylar } from '../../_utils/traffic'
import { Section } from '../Section'
import { ShareList } from '../ShareList'
import { StackedBar } from '../StackedBar'

const CARD = 'min-w-0 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900'
const HEAD = 'flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-slate-600 dark:text-slate-400'

/*
 * What the server is actually being asked to do: a wall of counters says the
 * system is busy, this says WHAT it is busy with.
 */
export function BreakdownSection({ snapshot, failed }: { snapshot: Json; failed: boolean }) {
  const empty = failed ? 'Okunamadı.' : 'Henüz istek kaydı yok.'
  return (
    <Section title="Trafik dağılımı" subtitle="İsteklerin nasıl sonuçlandığı ve yükü hangi uçların taşıdığı — açılıştan bu yana.">
      <div className="grid gap-3 lg:grid-cols-2">
        <div className={CARD}>
          <div className={HEAD}>
            <Activity size={14} />
            Sonuçlar
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">İstemci hatası birinin hatalı istek göndermesi; sunucu hatası bizim.</p>
          <div className="mt-4">
            <StackedBar parcalar={durumGruplari(counts(snapshot, 'application.requests.byStatus'))} bosMesaj={empty} />
          </div>
          <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-800">
            <div className={HEAD}>Metotlar</div>
            <div className="mt-3">
              <ShareList satirlar={paylar(counts(snapshot, 'application.requests.byMethod'), 5)} bosMesaj={empty} />
            </div>
          </div>
        </div>
        <div className={CARD}>
          <div className={HEAD}>
            <ServerCog size={14} />
            En çok çağrılan uçlar
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">Çubuk, en yoğun uca göre ölçeklenir; yüzde toplam içindeki payıdır.</p>
          <div className="mt-4">
            <ShareList satirlar={paylar(counts(snapshot, 'application.requests.byEndpoint'), 8)} bosMesaj={empty} />
          </div>
        </div>
      </div>
    </Section>
  )
}
