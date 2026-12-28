import type { MapRow } from '../_utils/reportRows'
import { RowsSkeleton } from './ReportCard'

/* ───────────── Factory map heat (rapor 11) ───────────── */

function heatColor(openCount: number, max: number) {
  if (max <= 0) return '#34d399'
  const ratio = Math.min(openCount / max, 1)
  if (ratio >= 0.66) return '#f87171'
  if (ratio >= 0.33) return '#fbbf24'
  return '#34d399'
}

export function FactoryMapHeat({ mapHeat, loading }: { mapHeat: readonly MapRow[]; loading: boolean }) {
  if (loading && mapHeat.length === 0) return <RowsSkeleton />
  const placed = mapHeat.filter((l) => l.map_x != null && l.map_y != null)
  const unplaced = mapHeat.filter((l) => l.map_x == null || l.map_y == null)
  const maxOpen = Math.max(1, ...mapHeat.map((l) => Number(l.open_findings)))

  return (
    <div className="space-y-3">
      <div className="relative w-full overflow-hidden rounded-lg border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950/60" style={{ aspectRatio: '16/9' }}>
        {/* Kroki placeholder — gerçek kroki görseli eklendiğinde arka plana konabilir */}
        <div className="absolute inset-0 grid grid-cols-8 grid-rows-4 opacity-20">
          {Array.from({ length: 32 }).map((_, i) => (
            <div key={i} className="border border-slate-300 dark:border-slate-700" />
          ))}
        </div>
        <div className="absolute left-2 top-2 text-xs text-slate-600 dark:text-slate-300">
          Fabrika Krokisi (lokasyon koordinatları Ana Veri Yönetimi'nden girilebilir)
        </div>
        {placed.map((l) => (
          <div
            key={l.id}
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${Number(l.map_x)}%`, top: `${Number(l.map_y)}%` }}
            title={`${l.name} — Açık: ${Number(l.open_findings)}, Toplam: ${Number(l.total_findings)}${l.avg_close_days != null ? `, Ort. kapama: ${l.avg_close_days} gün` : ''}`}
          >
            <div
              className="flex items-center justify-center rounded-full font-bold text-slate-950 shadow-lg"
              style={{
                backgroundColor: heatColor(Number(l.open_findings), maxOpen),
                width: 28 + Math.min(Number(l.open_findings), 10) * 2,
                height: 28 + Math.min(Number(l.open_findings), 10) * 2,
                fontSize: 12,
              }}
            >
              {Number(l.open_findings)}
            </div>
            <div className="mt-0.5 max-w-[80px] truncate text-center text-[9px] text-slate-700 dark:text-slate-300">{l.name}</div>
          </div>
        ))}
        {placed.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
            Henüz koordinatı girilmiş lokasyon yok.
          </div>
        )}
      </div>

      {unplaced.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {unplaced.map((l) => (
            <span
              key={l.id}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950/40 px-2 py-1 text-[11px] text-slate-700 dark:text-slate-300"
              title="Kroki koordinatı girilmemiş"
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: heatColor(Number(l.open_findings), maxOpen) }}
              />
              {l.name} ({Number(l.open_findings)})
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
