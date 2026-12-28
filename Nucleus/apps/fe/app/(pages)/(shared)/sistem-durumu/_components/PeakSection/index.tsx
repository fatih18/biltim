import { amount, INK, overTone, percent, usageTone } from '../../_utils/format'
import type { Json } from '../../_utils/json'
import { storedPeak } from '../../_utils/peak'
import { Section } from '../Section'

const CARD = 'rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900'

function Moment({ label, value, ink }: { label: string; value: string; ink: string }) {
  return (
    <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-950/50">
      <div className="text-xs text-slate-500 dark:text-slate-400">{label}</div>
      <div className={`mt-1 text-lg font-semibold ${ink}`}>{value}</div>
    </div>
  )
}

export function PeakSection({ snapshot, failed }: { snapshot: Json; failed: boolean }) {
  const peak = storedPeak(snapshot)
  return (
    <Section title="Taşınan en yüksek yük" subtitle="Bu kurulumun bugüne kadar karşıladığı en yoğun dakika — tahmin değil, kayıtlı ölçüm.">
      {peak ? (
        <div className={CARD}>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-3xl font-semibold text-slate-900 dark:text-slate-100">{peak.requestsPerMinute}</span>
            <span className="text-sm text-slate-600 dark:text-slate-400">istek / dakika</span>
            {peak.at ? (
              <span className="text-xs text-slate-500 dark:text-slate-400">{new Date(peak.at).toLocaleString('tr-TR')}</span>
            ) : null}
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Moment label="O anki işlemci" value={percent(peak.cpu)} ink={INK[usageTone(peak.cpu)]} />
            <Moment label="O anki p95 yanıt" value={amount(peak.responseTime, ' ms')} ink={INK.neutral} />
            <Moment label="O anki sunucu hata oranı" value={percent(peak.errorRate)} ink={INK[overTone(peak.errorRate, 0, 'bad')]} />
          </div>
          {/* Deliberately a floor, not a ceiling: nothing is extrapolated from it. */}
          <p className="mt-4 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Bu bir <span className="font-medium">taban</span>: sistemin bu yükü taşıdığı ölçüldü. Üst sınır, bir şey bozulana kadar
            yüklenerek yapılan bir koşuyla belirlenir; öyle bir koşu yapılmadıkça buraya bir kapasite sayısı yazmak ölçülmemiş bir şeyi
            uydurmak olur.
          </p>
        </div>
      ) : (
        <div className={`${CARD} text-sm text-slate-600 dark:text-slate-400`}>
          {failed ? 'Okunamadı.' : 'Henüz kayıtlı bir tepe yok. Sistem trafik taşıdıkça bu kutu o anın rakamlarıyla dolar.'}
        </div>
      )}
    </Section>
  )
}
