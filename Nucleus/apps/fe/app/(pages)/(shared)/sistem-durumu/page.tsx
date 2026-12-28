'use client'

import { RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { AlertsSection } from './_components/AlertsSection'
import { BreakdownSection } from './_components/BreakdownSection'
import { DatabaseSection } from './_components/DatabaseSection'
import { HealthSection } from './_components/HealthSection'
import { LogSection } from './_components/LogSection'
import { PeakSection } from './_components/PeakSection'
import { ReadProblems } from './_components/ReadProblems'
import { ResourceSection } from './_components/ResourceSection'
import { StatusSkeleton } from './_components/StatusSkeleton'
import { TrafficSection } from './_components/TrafficSection'
import { useSystemStatus } from './_hooks/useSystemStatus'
import { problemLines } from './_utils/reading'

export default function SystemStatusPage() {
  const [logLevel, setLogLevel] = useState('')
  const [logTerm, setLogTerm] = useState('')
  const [logTermApplied, setLogTermApplied] = useState('')

  // The typed term is debounced before it becomes a request.
  useEffect(() => {
    const timer = setTimeout(() => setLogTermApplied(logTerm.trim()), 350)
    return () => clearTimeout(timer)
  }, [logTerm])

  const status = useSystemStatus({ level: logLevel, term: logTermApplied })
  const { state, snapshot } = status

  const problems = state
    ? problemLines([
        { name: 'sağlık yoklaması', problem: state.readiness.code === 503 ? null : state.readiness.problem },
        { name: 'ölçümler', problem: state.snapshot.problem },
        { name: 'son bir saatin geçmişi', problem: state.history.problem },
        { name: 'uyarılar', problem: state.alerts.problem },
        { name: 'sunucu kayıtları', problem: state.logs.problem },
      ])
    : []
  const failed = Boolean(state?.snapshot.problem)
  const trend = { samples: status.history, failed: Boolean(state?.history.problem) }

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-8 text-slate-900 dark:bg-slate-950 dark:text-slate-50 md:px-8">
      <div className="mx-auto max-w-7xl space-y-8">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold md:text-2xl">Sistem Durumu</h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Servislerin ayakta olup olmadığını, yükü ve sunucunun kendi kayıtlarını tek ekranda gösterir.
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {state ? `Son okuma ${new Date(state.readAt).toLocaleTimeString('tr-TR')} · ` : ''}Sekme açıkken 30 saniyede bir yenilenir.
            </p>
          </div>
          <button
            type="button"
            onClick={status.refresh}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw size={14} aria-hidden className={status.isLoading ? 'animate-spin' : ''} />
            Yenile
          </button>
        </header>

        {state ? (
          <>
            <ReadProblems lines={problems} />
            <HealthSection readiness={state.readiness} latencyMs={state.latencyMs} snapshot={snapshot} />
            <ResourceSection snapshot={snapshot} trend={trend} />
            <TrafficSection snapshot={snapshot} trend={trend} />
            <BreakdownSection snapshot={snapshot} failed={failed} />
            <DatabaseSection snapshot={snapshot} trend={trend} />
            <PeakSection snapshot={snapshot} failed={failed} />
            <AlertsSection alerts={status.alerts} />
            <LogSection
              logs={status.logs}
              levelCounts={status.levelCounts}
              level={logLevel}
              term={logTerm}
              problem={state.logs.problem ? (problemLines([{ name: 'kayıtlar', problem: state.logs.problem }])[0] ?? null) : null}
              onLevel={setLogLevel}
              onTerm={setLogTerm}
            />
          </>
        ) : (
          <StatusSkeleton />
        )}
      </div>
    </main>
  )
}
