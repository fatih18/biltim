import type { SummaryRow } from '../_utils/summaryTotals'
import { RowsSkeleton } from './ReportCard'

const HEADINGS = ['Denetim', 'Ort. Puan', 'Açık', 'Kapalı', 'Geciken']
const count = (v: SummaryRow[string]) => Number(v) || 0
const scoreColor = (score: number) =>
  score >= 75 ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'

/** Rapor 10: audits, average score and findings per department. */
export function DepartmentSummaryTable(props: { rows: readonly SummaryRow[]; loading: boolean }) {
  if (props.loading && props.rows.length === 0) return <RowsSkeleton />
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region must be reachable by keyboard
    <div tabIndex={0} role="region" aria-label="Müdürlük bazlı özet tablosu" className="overflow-x-auto focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-500">
      <table className="min-w-full text-left text-xs text-slate-800 dark:text-slate-200">
        <thead className="text-[11px] uppercase tracking-wide text-slate-600 dark:text-slate-400">
          <tr>
            <th className="px-3 py-2">Müdürlük</th>
            {HEADINGS.map((heading) => (
              <th key={heading} className="px-3 py-2 text-center">{heading}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {props.rows.map((r) => (
            <tr key={String(r.department_name ?? '')} className="border-t border-slate-300 dark:border-slate-800/80">
              <td className="px-3 py-2">{String(r.department_name ?? '')}</td>
              <td className="px-3 py-2 text-center">{count(r.audit_count)}</td>
              <td className={`px-3 py-2 text-center font-semibold ${scoreColor(count(r.avg_total))}`}>
                {r.avg_total != null ? count(r.avg_total).toFixed(1) : '-'}
              </td>
              <td className="px-3 py-2 text-center text-rose-700 dark:text-rose-300">{count(r.open_findings)}</td>
              <td className="px-3 py-2 text-center text-emerald-700 dark:text-emerald-300">{count(r.closed_findings)}</td>
              <td className="px-3 py-2 text-center text-amber-700 dark:text-amber-300">{count(r.overdue_findings)}</td>
            </tr>
          ))}
          {props.rows.length === 0 ? (
            <tr>
              <td colSpan={6} className="px-3 py-4 text-center text-slate-600 dark:text-slate-400">Veri yok.</td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  )
}
