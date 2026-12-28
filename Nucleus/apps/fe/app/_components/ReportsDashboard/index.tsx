'use client'

import { useState } from 'react'
import { BEFORE_AFTER_SHOWN, BeforeAfterReport } from './_components/BeforeAfterReport'
import { DepartmentSummaryTable } from './_components/DepartmentSummaryTable'
import { FactoryMapHeat } from './_components/FactoryMapHeat'
import { FindingTypeChart } from './_components/FindingTypeChart'
import { LocationCharts } from './_components/LocationCharts'
import { LocationFormExport } from './_components/LocationFormExport'
import { OverdueTable } from './_components/OverdueTable'
import { Card, CardHeadingLevel } from './_components/ReportCard'
import { ReportFilters } from './_components/ReportFilters'
import { ScoreTrendChart } from './_components/ScoreTrendChart'
import { SummaryCards } from './_components/SummaryCards'
import { useDashboard } from './_hooks/useDashboard'
import { useReportExport } from './_hooks/useReportExport'
import { summaryTotals } from './_utils/summaryTotals'

/** All report cards; `compact` is the home page's shorter set. */
export function ReportsDashboard({ compact = false }: { compact?: boolean }) {
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const { data, loading, error, refresh } = useDashboard(dateFrom, dateTo)
  const exports = useReportExport(dateFrom, dateTo)

  if (error) {
    return (
      <div role="alert" className="rounded-xl border border-rose-300 bg-rose-100 p-4 text-sm text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/30 dark:text-rose-200">
        {error}
        <button type="button" onClick={refresh} className="ml-3 underline">
          Tekrar dene
        </button>
      </div>
    )
  }

  return (
    <CardHeadingLevel.Provider value={compact ? 'h3' : 'h2'}>
      <div className="space-y-4">
        <ReportFilters
          dateFrom={dateFrom}
          dateTo={dateTo}
          onDateFrom={setDateFrom}
          onDateTo={setDateTo}
          loading={loading}
          onRefresh={refresh}
          exporting={exports.exportingAll}
          onExportAll={exports.exportAll}
        />
        <SummaryCards totals={summaryTotals(data)} />
        <Card title="5S Puan Trendi" subtitle="Denetim dönemlerine göre ortalama puan — hedef karşılaştırmalı" {...exports.section('scoreTrend')}>
          <ScoreTrendChart rows={data.scoreTrend} />
        </Card>
        <Card title="Bulgu Tipine Göre Dağılım" subtitle="Her bulgu tipinde kaç bulgu var, durumlarına göre" {...exports.section('byFindingType')}>
          <FindingTypeChart rows={data.byFindingType} loading={loading} />
        </Card>
        <LocationCharts data={data} loading={loading} exports={exports} />
        <Card
          title="Müdürlük Bazlı Özet"
          subtitle="Denetim sayısı, ortalama puan ve bulgu durumları (müdürlük eşlemesi Ana Veri Yönetimi'ndeki lokasyonlardan gelir)"
          {...exports.section('departmentSummary')}
        >
          <DepartmentSummaryTable rows={data.departmentSummary} loading={loading} />
        </Card>
        <Card
          title="Termin Tarihi Geçmiş Aksiyonlar"
          subtitle="Termini geçmiş, henüz kapatılmamış bulgular (Açık ve Devam Ediyor)"
          {...exports.section('overdueActions')}
        >
          <OverdueTable rows={data.overdueActions} loading={loading} />
        </Card>
        {compact ? null : (
          <>
            <Card
              title="5S Denetim Bulgu ve Soru Formu"
              subtitle="Bir lokasyonun yılı, gönderdiğiniz form düzeninde: fotoğraflı bulgu listesi ve her denetimin soru-cevap sayfası"
            >
              <LocationFormExport />
            </Card>
            <Card
              title="Fabrika Krokisi — Bulgu Isı Haritası"
              subtitle="Tüm zamanlar (tarih aralığından bağımsız). Açık bulgu sayısına göre kırmızı/sarı/yeşil; büyüklük yoğunluğu gösterir"
              {...exports.section('mapHeat')}
            >
              <FactoryMapHeat mapHeat={data.mapHeat} loading={loading} />
            </Card>
            <Card
              title="Önce / Sonra Fotoğraflı Bulgular"
              subtitle={`Kapatılmış bulguların iyileştirme fotoğrafları. En yeni ${BEFORE_AFTER_SHOWN} bulgu gösterilir; Excel tümünü listeler.`}
              {...exports.beforeAfter}
            >
              <BeforeAfterReport dateFrom={dateFrom} dateTo={dateTo} />
            </Card>
          </>
        )}
      </div>
    </CardHeadingLevel.Provider>
  )
}
