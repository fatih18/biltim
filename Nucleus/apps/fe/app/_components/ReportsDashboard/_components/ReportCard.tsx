'use client'

import { Download, Loader2 } from 'lucide-react'
import { createContext, type ReactNode, useContext } from 'react'

/** Card heading level: h2 under the /raporlar h1, h3 under the home page's "5S Rapor Özeti" h2. */
export const CardHeadingLevel = createContext<'h2' | 'h3'>('h2')

export function Card(props: {
  title: string
  subtitle?: string
  children: ReactNode
  className?: string
  /** Every report downloads as Excel (7 Oct request). */
  onExport?: () => void
  exporting?: boolean
}) {
  const Heading = useContext(CardHeadingLevel)
  return (
    // min-w-0: a grid item otherwise cannot shrink below its content, and the chart's wrapper
    // (recharts) kept the card wider than a 320 px phone.
    <section className={`min-w-0 rounded-xl border border-slate-300 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-4 ${props.className ?? ''}`}>
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <Heading className="text-sm font-semibold text-slate-900 dark:text-slate-100">{props.title}</Heading>
          {props.subtitle && <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">{props.subtitle}</p>}
        </div>
        {props.onExport && (
          <button
            type="button"
            onClick={props.onExport}
            disabled={props.exporting}
            className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-md border border-emerald-700/50 sm:min-h-7 bg-white dark:bg-slate-950/60 px-2 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 hover:dark:bg-emerald-950/30 disabled:opacity-50"
            title="Bu raporu Excel olarak indir"
          >
            {props.exporting ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}
            Excel
          </button>
        )}
      </div>
      {props.children}
    </section>
  )
}

/** Holds a card's place while its rows are on the way. */
export function RowsSkeleton() {
  return (
    <div role="status" aria-label="Yükleniyor" className="space-y-2">
      {[100, 92, 84].map((w) => (
        <div key={w} className="h-6 animate-pulse rounded bg-slate-200 dark:bg-slate-800" style={{ width: `${w}%` }} />
      ))}
    </div>
  )
}
