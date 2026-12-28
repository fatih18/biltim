'use client'

import { Download, Loader2, RefreshCw } from 'lucide-react'
import { useId } from 'react'
import { DateInput } from '@/app/_components/DateInput'

const DATE_INPUT =
  'date-dark min-h-11 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 px-3 py-2 text-xs outline-none ring-sky-500/40 focus:border-sky-400 focus:ring-2'

function DateField(props: { label: string; value: string; onChange: (value: string) => void }) {
  const id = useId()
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-[11px] font-medium text-slate-700 dark:text-slate-300">
        {props.label}
      </label>
      <DateInput id={id} value={props.value} onChange={props.onChange} className={DATE_INPUT} />
    </div>
  )
}

/** The date window of every card, and the two buttons that act on all of them. */
export function ReportFilters(props: {
  dateFrom: string
  dateTo: string
  onDateFrom: (value: string) => void
  onDateTo: (value: string) => void
  loading: boolean
  onRefresh: () => void
  exporting: boolean
  onExportAll: () => void
}) {
  return (
    <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-300 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3">
      <DateField label="Başlangıç" value={props.dateFrom} onChange={props.onDateFrom} />
      <DateField label="Bitiş" value={props.dateTo} onChange={props.onDateTo} />
      <button
        type="button"
        onClick={props.onRefresh}
        disabled={props.loading}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/60 px-3 py-2 text-xs hover:bg-slate-100 sm:min-h-9 hover:dark:bg-slate-950 disabled:opacity-50"
      >
        {props.loading ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
        Yenile
      </button>
      <button
        type="button"
        onClick={props.onExportAll}
        disabled={props.exporting}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-emerald-700/50 bg-white dark:bg-slate-950/60 px-3 py-2 text-xs font-medium sm:min-h-9 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 hover:dark:bg-emerald-950/30 disabled:opacity-50"
        title="Tüm raporlar, her biri ayrı sayfada"
      >
        {props.exporting ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
        Tümünü Excel'e aktar
      </button>
    </div>
  )
}
