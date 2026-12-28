'use client'

import React from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Download, Loader2, RefreshCw } from 'lucide-react'
import { DateInput } from '@/app/_components/DateInput'
import { useGenericApiActions } from '@/app/_hooks/UseNucleusApi'
import { toast } from 'sonner'
import { LocationFormExport } from './_components/LocationFormExport'
import { downloadFile } from '@/app/_utils/downloadFile'
import { reportDownloadFailureMessage } from './_utils/downloadFailureMessage'
import { FindingTypeChart } from './_components/FindingTypeChart'
import type { FindingTypeRow } from './_utils/findingTypeRows'
import { BEFORE_AFTER_SHOWN, BeforeAfterReport } from './_components/BeforeAfterReport'
import { FactoryMapHeat } from './_components/FactoryMapHeat'
import { OverdueTable } from './_components/OverdueTable'
import { PlanComplianceTable } from './_components/PlanComplianceTable'
import { Card, CardHeadingLevel } from './_components/ReportCard'
import { SummaryCards } from './_components/SummaryCards'
import type { MapRow, OverdueRow, PlanRow } from './_utils/reportRows'
import { type SummaryRow, summaryTotals } from './_utils/summaryTotals'

/* ───────────── Types ───────────── */

type Row = Record<string, unknown>

type DashboardData = {
  byLocationType: Row[]
  byFindingType: FindingTypeRow[]
  statusCounts: Row[]
  overdueActions: OverdueRow[]
  scoresByDepartment: Row[]
  byStepCode: Row[]
  scoreTrend: SummaryRow[]
  planCompliance: PlanRow[]
  findingsPerTeam: Row[]
  departmentSummary: SummaryRow[]
  mapHeat: MapRow[]
}

const CHART_COLORS = [
  '#38bdf8', '#34d399', '#fbbf24', '#f87171', '#a78bfa',
  '#fb923c', '#22d3ee', '#e879f9', '#a3e635', '#f472b6',
]

const num = (v: unknown) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}
const str = (v: unknown) => String(v ?? '')

const tooltipStyle = {
  backgroundColor: '#0f172a',
  border: '1px solid #334155',
  borderRadius: 8,
  fontSize: 12,
}

/* ───────────── Pivot helpers ───────────── */

function pivot(rows: Row[], rowKey: string, colKey: string, valueKey: string) {
  const cols = new Set<string>()
  const map = new Map<string, Record<string, number | string>>()
  for (const r of rows) {
    const rk = str(r[rowKey]) || 'Bilinmiyor'
    const ck = str(r[colKey]) || 'Bilinmiyor'
    cols.add(ck)
    const entry = map.get(rk) ?? { name: rk }
    entry[ck] = num(entry[ck]) + num(r[valueKey])
    map.set(rk, entry)
  }
  return { data: Array.from(map.values()), columns: Array.from(cols) }
}

/* ───────────── Main dashboard ───────────── */

export function ReportsDashboard({ compact = false }: { compact?: boolean }) {
  const [data, setData] = React.useState<DashboardData | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [dateFrom, setDateFrom] = React.useState('')
  const fromId = React.useId()
  const toId = React.useId()
  const [dateTo, setDateTo] = React.useState('')
  const [exporting, setExporting] = React.useState<string | null>(null)

  const exportSection = React.useCallback(
    async (section: string, path = '/reports/dashboard.xlsx', extra: Record<string, string> = {}) => {
      setExporting(section)
      try {
        const result = await downloadFile(
          path,
          {
            ...(path === '/reports/dashboard.xlsx' && section !== 'all' ? { section } : {}),
            date_from: dateFrom,
            date_to: dateTo,
            ...extra,
          },
          'rapor.xlsx'
        )
        // A toast, not the load-error state: that one replaces the whole dashboard.
        if (!result.ok) toast.error(reportDownloadFailureMessage(result.status, result.message))
      } finally {
        setExporting(null)
      }
    },
    [dateFrom, dateTo]
  )
  const exp = (section: string) => ({
    onExport: () => exportSection(section),
    exporting: exporting === section,
  })

  const actions = useGenericApiActions()

  /**
   * Doğrudan backend'e, nucleus endpoint'i üzerinden.
   *
   * Eskiden tarayıcıdan `fetch('/api/reports/dashboard')` ile Next route
   * handler'ına gidiliyor, o da cookie'yi elle backend'e taşıyordu. Bu ara
   * katman hem gereksizdi hem de oturum çerezine tarayıcı tarafından
   * erişilmesini gerektiriyordu; artık çağrı diğer tüm uç noktalarla aynı
   * yoldan (server action) gidiyor.
   */
  const fetchData = React.useCallback(() => {
    setLoading(true)
    setError(null)

    const payload: Record<string, string> = {}
    if (dateFrom) payload.date_from = dateFrom
    if (dateTo) payload.date_to = dateTo

    /*
     * The semicolon is load-bearing. Without it JavaScript joins this line to
     * the one above — `payload.date_to = dateTo(actions as any)...` — so the
     * whole call became the body of `if (dateTo)`. With no date set the report
     * never fetched at all; with one set it threw "dateTo is not a function".
     * The dashboard was dead either way, and only the type check found it.
     */
    ;(actions as any).GET_REPORTS_DASHBOARD?.start({
      payload,
      onAfterHandle: (res: unknown) => {
        const body = res as { data?: unknown } | undefined
        setData((body?.data ?? res) as DashboardData)
        setLoading(false)
      },
      onErrorHandle: (err: unknown) => {
        console.error('dashboard report error', err)
        const message = (err as { message?: string })?.message
        setError(message || 'Rapor verisi alınamadı')
        setLoading(false)
      },
    })
    /*
     * `actions` is deliberately not a dependency.
     *
     * useGenericApiActions() builds a new object on every render, so listing it
     * here gave fetchData a new identity every render, which re-ran the effect
     * below, which fetched, which setState'd, which rendered — a loop with no
     * end. Measured on this screen with one audit and one finding in the
     * database: 211 server-action requests for a single page load, and still
     * climbing for as long as the tab stayed open. Next serialises server
     * actions, so they queue behind each other as well.
     */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateFrom, dateTo])

  React.useEffect(() => {
    fetchData()
  }, [fetchData])

  const locationTypePivot = React.useMemo(
    () => pivot(data?.byLocationType ?? [], 'location_name', 'finding_type', 'count'),
    [data]
  )
  const stepCodePivot = React.useMemo(
    () => pivot(data?.byStepCode ?? [], 'location_name', 'step_code', 'count'),
    [data]
  )
  const statusPivot = React.useMemo(() => {
    const rows = (data?.statusCounts ?? []).map((r) => ({
      ...r,
      status_label: str(r.status) === 'open' ? 'Açık' : str(r.status) === 'in_progress' ? 'Devam Ediyor' : 'Kapalı',
    }))
    return pivot(rows, 'location_name', 'status_label', 'count')
  }, [data])

  const totals = summaryTotals({
    departmentSummary: data?.departmentSummary ?? [],
    scoreTrend: data?.scoreTrend ?? [],
    overdueActions: data?.overdueActions ?? [],
    mapHeat: data?.mapHeat ?? [],
  })

  if (error) {
    return (
      <div className="rounded-xl border border-rose-800/60 bg-rose-100 dark:bg-rose-950/30 p-4 text-sm text-rose-700 dark:text-rose-200">
        {error}
        <button type="button" onClick={fetchData} className="ml-3 underline">
          Tekrar dene
        </button>
      </div>
    )
  }

  return (
    <CardHeadingLevel.Provider value={compact ? 'h3' : 'h2'}>
    <div className="space-y-4">
      {/* Filtre çubuğu */}
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-300 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3">
        <div className="space-y-1">
          <label htmlFor={fromId} className="block text-[11px] font-medium text-slate-700 dark:text-slate-300">Başlangıç</label>
          <DateInput
            id={fromId}
            value={dateFrom}
            onChange={setDateFrom}
            className="date-dark min-h-11 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 px-3 py-2 text-xs outline-none ring-sky-500/40 focus:border-sky-400 focus:ring-2"
          />
        </div>
        <div className="space-y-1">
          <label htmlFor={toId} className="block text-[11px] font-medium text-slate-700 dark:text-slate-300">Bitiş</label>
          <DateInput
            id={toId}
            value={dateTo}
            onChange={setDateTo}
            className="date-dark min-h-11 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 px-3 py-2 text-xs outline-none ring-sky-500/40 focus:border-sky-400 focus:ring-2"
          />
        </div>
        <button
          type="button"
          onClick={fetchData}
          disabled={loading}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/60 px-3 py-2 text-xs hover:bg-slate-100 sm:min-h-9 hover:dark:bg-slate-950 disabled:opacity-50"
        >
          {loading ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
          Yenile
        </button>
        <button
          type="button"
          onClick={() => exportSection('all')}
          disabled={exporting === 'all'}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-emerald-700/50 bg-white dark:bg-slate-950/60 px-3 py-2 text-xs font-medium sm:min-h-9 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 hover:dark:bg-emerald-950/30 disabled:opacity-50"
          title="Tüm raporlar, her biri ayrı sayfada"
        >
          {exporting === 'all' ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
          Tümünü Excel'e aktar
        </button>
      </div>

      {/* Özet kartlar (rapor 2 + 10 özet) */}
      <SummaryCards totals={totals} />

      {/* Rapor 7: Puan trendi */}
      <Card title="5S Puan Trendi" subtitle="Denetim dönemlerine göre ortalama puan — hedef karşılaştırmalı" {...exp('scoreTrend')}>
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={data?.scoreTrend ?? []}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="period" stroke="#94a3b8" fontSize={12} />
            <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={12} />
            <Tooltip contentStyle={tooltipStyle} />
            <Legend
              wrapperStyle={{ fontSize: 12 }}
              /* the swatch carries the colour; the label reads as text (§3.3) */
              formatter={(value) => (
                <span className="text-slate-700 dark:text-slate-300">{value}</span>
              )}
            />
            <ReferenceLine
              y={75}
              stroke="#f59e0b"
              strokeDasharray="6 3"
              label={{ value: 'Hedef 75', fill: '#f59e0b', fontSize: 12, position: 'insideTopLeft' }}
            />
            <Line type="monotone" dataKey="avg_total" name="Ortalama Puan" stroke="#38bdf8" strokeWidth={2} dot />
            <Line type="monotone" dataKey="avg_target" name="Hedef" stroke="#f59e0b" strokeWidth={1} strokeDasharray="4 4" dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </Card>

      <Card title="Bulgu Tipine Göre Dağılım" subtitle="Her bulgu tipinde kaç bulgu var, durumlarına göre" {...exp('byFindingType')}>
        <FindingTypeChart rows={data?.byFindingType ?? []} loading={loading} />
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Rapor 1: Bölge × bulgu tipi */}
        <Card title="Bölge / Bulgu Tipi Dağılımı" subtitle="Hangi bölgede hangi tip bulgular yoğun" {...exp('byLocationType')}>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={locationTypePivot.data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} interval={0} angle={-25} textAnchor="end" height={60} />
              <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={12} />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend
              wrapperStyle={{ fontSize: 12 }}
              /* the swatch carries the colour; the label reads as text (§3.3) */
              formatter={(value) => (
                <span className="text-slate-700 dark:text-slate-300">{value}</span>
              )}
            />
              {locationTypePivot.columns.map((c, i) => (
                <Bar key={c} dataKey={c} stackId="a" fill={CHART_COLORS[i % CHART_COLORS.length]} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </Card>

        {/* Rapor 2: Açık/Kapalı bulgu */}
        <Card title="Açık / Kapalı Bulgu Sayıları" subtitle="Bölge bazında durum dağılımı" {...exp('statusCounts')}>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={statusPivot.data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} interval={0} angle={-25} textAnchor="end" height={60} />
              <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={12} />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend
              wrapperStyle={{ fontSize: 12 }}
              /* the swatch carries the colour; the label reads as text (§3.3) */
              formatter={(value) => (
                <span className="text-slate-700 dark:text-slate-300">{value}</span>
              )}
            />
              <Bar dataKey="Açık" fill="#f87171" />
              <Bar dataKey="Devam Ediyor" fill="#fbbf24" />
              <Bar dataKey="Kapalı" fill="#34d399" />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        {/* Rapor 5: Puanlar bölge bazında */}
        <Card title="Bölge Bazında Puanlar" subtitle="Ortalama toplam puan (hedef çizgisi 75)" {...exp('scoresByDepartment')}>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data?.scoresByDepartment ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="department_name" stroke="#94a3b8" fontSize={12} interval={0} angle={-25} textAnchor="end" height={60} />
              <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={12} />
              <Tooltip contentStyle={tooltipStyle} />
              <ReferenceLine y={75} stroke="#f59e0b" strokeDasharray="6 3" />
              <Bar dataKey="avg_total" name="Ort. Puan" fill="#38bdf8" />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        {/* Rapor 6: Bölge × S adımı */}
        <Card title="Bölge / 5S Adımı Dağılımı" subtitle="Bulgular hangi S adımından çıkıyor" {...exp('byStepCode')}>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={stepCodePivot.data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} interval={0} angle={-25} textAnchor="end" height={60} />
              <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={12} />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend
              wrapperStyle={{ fontSize: 12 }}
              /* the swatch carries the colour; the label reads as text (§3.3) */
              formatter={(value) => (
                <span className="text-slate-700 dark:text-slate-300">{value}</span>
              )}
            />
              {stepCodePivot.columns.map((c, i) => (
                <Bar key={c} dataKey={c} stackId="s" fill={CHART_COLORS[i % CHART_COLORS.length]} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </Card>

        {/* Rapor 9: Ekip başına ortalama bulgu */}
        <Card title="Denetim Başına Ortalama Bulgu" subtitle="Ekip bazında bulgu yoğunluğu" {...exp('findingsPerTeam')}>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data?.findingsPerTeam ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="team_name" stroke="#94a3b8" fontSize={12} interval={0} angle={-25} textAnchor="end" height={60} />
              <YAxis stroke="#94a3b8" fontSize={12} />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend
              wrapperStyle={{ fontSize: 12 }}
              /* the swatch carries the colour; the label reads as text (§3.3) */
              formatter={(value) => (
                <span className="text-slate-700 dark:text-slate-300">{value}</span>
              )}
            />
              <Bar dataKey="avg_findings_per_audit" name="Ort. Bulgu / Denetim" fill="#a78bfa" />
              <Bar dataKey="audit_count" name="Denetim Sayısı" fill="#38bdf8" />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        {/* Rapor 8: Denetim planına uyum */}
        <Card title="Denetim Planına Uyum" subtitle="Planlanan tarihi seçili aralıkta olan planların durumu ve katılım bilgisi" {...exp('planCompliance')}>
          <PlanComplianceTable rows={data?.planCompliance ?? []} loading={loading} />
        </Card>
      </div>

      {/* Rapor 10: Müdürlük bazlı özet */}
      <Card title="Müdürlük Bazlı Özet" subtitle="Denetim sayısı, ortalama puan ve bulgu durumları (müdürlük eşlemesi Ana Veri Yönetimi'ndeki lokasyonlardan gelir)" {...exp('departmentSummary')}>
        <div tabIndex={0} role="region" aria-label="Müdürlük bazlı özet tablosu" className="overflow-x-auto focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-500">
          <table className="min-w-full text-left text-xs text-slate-800 dark:text-slate-200">
            <thead className="text-[11px] uppercase tracking-wide text-slate-600 dark:text-slate-400">
              <tr>
                <th className="px-3 py-2">Müdürlük</th>
                <th className="px-3 py-2 text-center">Denetim</th>
                <th className="px-3 py-2 text-center">Ort. Puan</th>
                <th className="px-3 py-2 text-center">Açık</th>
                <th className="px-3 py-2 text-center">Kapalı</th>
                <th className="px-3 py-2 text-center">Geciken</th>
              </tr>
            </thead>
            <tbody>
              {(data?.departmentSummary ?? []).map((r, i) => (
                <tr key={i} className="border-t border-slate-300 dark:border-slate-800/80">
                  <td className="px-3 py-2">{str(r.department_name)}</td>
                  <td className="px-3 py-2 text-center">{num(r.audit_count)}</td>
                  <td className={`px-3 py-2 text-center font-semibold ${num(r.avg_total) >= 75 ?'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}`}>
                    {r.avg_total != null ? num(r.avg_total).toFixed(1) : '-'}
                  </td>
                  <td className="px-3 py-2 text-center text-rose-700 dark:text-rose-300">{num(r.open_findings)}</td>
                  <td className="px-3 py-2 text-center text-emerald-700 dark:text-emerald-300">{num(r.closed_findings)}</td>
                  <td className="px-3 py-2 text-center text-amber-700 dark:text-amber-300">{num(r.overdue_findings)}</td>
                </tr>
              ))}
              {(data?.departmentSummary ?? []).length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-4 text-center text-slate-500 dark:text-slate-400">Veri yok.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Rapor 4: Termin geçmiş aksiyonlar */}
      <Card title="Termin Tarihi Geçmiş Aksiyonlar" subtitle="Termini geçmiş, henüz kapatılmamış bulgular (Açık ve Devam Ediyor)" {...exp('overdueActions')}>
        <OverdueTable rows={data?.overdueActions ?? []} loading={loading} />
      </Card>

      {!compact && (
        <>
          <Card
            title="5S Denetim Bulgu ve Soru Formu"
            subtitle="Bir lokasyonun yılı, gönderdiğiniz form düzeninde: fotoğraflı bulgu listesi ve her denetimin soru-cevap sayfası"
          >
            <LocationFormExport />
          </Card>

          {/* Rapor 11: Fabrika krokisi ısı haritası */}
          <Card title="Fabrika Krokisi — Bulgu Isı Haritası" subtitle="Tüm zamanlar (tarih aralığından bağımsız). Açık bulgu sayısına göre kırmızı/sarı/yeşil; büyüklük yoğunluğu gösterir" {...exp('mapHeat')}>
            <FactoryMapHeat mapHeat={data?.mapHeat ?? []} loading={loading} />
          </Card>

          {/* Rapor 3: Önce / Sonra fotoğraflı rapor */}
          {/*
            The Excel holds the card's set: closed, in the date window, with at
            least one before AND one after photo (with_photos=1), narrowed to a
            field manager's locations by the server.
          */}
          <Card
            title="Önce / Sonra Fotoğraflı Bulgular"
            subtitle={`Kapatılmış bulguların iyileştirme fotoğrafları. En yeni ${BEFORE_AFTER_SHOWN} bulgu gösterilir; Excel tümünü listeler.`}
            onExport={() =>
              exportSection('closedFindings', '/reports/findings.xlsx', { status: 'closed', with_photos: '1' })
            }
            exporting={exporting === 'closedFindings'}
          >
            <BeforeAfterReport dateFrom={dateFrom} dateTo={dateTo} />
          </Card>
        </>
      )}
    </div>
    </CardHeadingLevel.Provider>
  )
}
