import { type PlanRow, reportStatusTr } from '../_utils/reportRows'
import { RowsSkeleton } from './ReportCard'

export function PlanComplianceTable({ rows, loading }: { rows: readonly PlanRow[]; loading: boolean }) {
  if (loading && rows.length === 0) return <RowsSkeleton />
  return (
    <div tabIndex={0} role="region" aria-label="Denetim planına uyum tablosu" className="overflow-x-auto focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-500">
      <table className="min-w-full text-left text-xs text-slate-800 dark:text-slate-200">
        <thead className="text-[11px] uppercase tracking-wide text-slate-600 dark:text-slate-400">
          <tr>
            <th className="px-3 py-2">Durum</th>
            <th className="px-3 py-2 text-center">Plan</th>
            <th className="px-3 py-2 text-center">Denetçi Katıldı</th>
            <th className="px-3 py-2 text-center">Saha Sor. Katıldı</th>
            <th className="px-3 py-2 text-center">Saha Sor. Katılmadı</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.status} className="border-t border-slate-300 dark:border-slate-800/80">
              <td className="px-3 py-2">{reportStatusTr(r.status)}</td>
              <td className="px-3 py-2 text-center">{r.count}</td>
              <td className="px-3 py-2 text-center text-emerald-700 dark:text-emerald-300">{r.auditor_attended}</td>
              <td className="px-3 py-2 text-center text-emerald-700 dark:text-emerald-300">{r.field_manager_attended}</td>
              <td className="px-3 py-2 text-center text-rose-700 dark:text-rose-300">{r.field_manager_missed}</td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={5} className="px-3 py-4 text-center text-slate-500 dark:text-slate-400">Veri yok.</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}
