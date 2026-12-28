import { type OverdueRow, overdueCutNote, reportStatusTr } from '../_utils/reportRows'
import { RowsSkeleton } from './ReportCard'

export function OverdueTable({ rows, loading }: { rows: readonly OverdueRow[]; loading: boolean }) {
  if (loading && rows.length === 0) return <RowsSkeleton />
  const cut = overdueCutNote(rows)
  return (
    <>
      {cut && <p className="mb-2 text-[11px] font-medium text-amber-700 dark:text-amber-300">{cut}</p>}
      <div tabIndex={0} role="region" aria-label="Termini geçmiş aksiyonlar tablosu" className="max-h-80 overflow-auto focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-500">
        <table className="min-w-full text-left text-xs text-slate-800 dark:text-slate-200">
          <thead className="sticky top-0 bg-white dark:bg-slate-900 text-[11px] uppercase tracking-wide text-slate-600 dark:text-slate-400">
            <tr>
              <th className="px-3 py-2">No</th>
              <th className="px-3 py-2">Durum</th>
              <th className="px-3 py-2">Lokasyon</th>
              <th className="px-3 py-2">Tip</th>
              <th className="px-3 py-2">Aksiyon</th>
              <th className="px-3 py-2">Termin</th>
              <th className="px-3 py-2 text-center">Gecikme</th>
              <th className="px-3 py-2">Sorumlu</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-slate-300 dark:border-slate-800/80">
                <td className="px-3 py-2 text-slate-600 dark:text-slate-400">{r.finding_no ?? '-'}</td>
                <td className="px-3 py-2 whitespace-nowrap">{reportStatusTr(r.status)}</td>
                <td className="px-3 py-2">{r.location_name}</td>
                <td className="px-3 py-2 text-sky-700 dark:text-sky-300">{r.finding_type}</td>
                <td className="px-3 py-2 max-w-[240px] truncate" title={r.action_to_take ?? ''}>{r.action_to_take || '-'}</td>
                <td className="px-3 py-2 whitespace-nowrap">{r.due_date}</td>
                <td className="px-3 py-2 text-center font-semibold text-rose-700 dark:text-rose-300">{r.overdue_days} gün</td>
                <td className="px-3 py-2">{r.responsible_name || '-'}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={8} className="px-3 py-4 text-center text-slate-500 dark:text-slate-400">Termini geçmiş aksiyon yok. 🎉</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
