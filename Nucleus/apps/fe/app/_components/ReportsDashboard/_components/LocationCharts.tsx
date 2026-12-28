'use client'

import type { ReportExport } from '../_hooks/useReportExport'
import type { ChartSeries } from '../_utils/categoryChart'
import { coloredSeries, type DashboardData, pivotCounts, withStatusLabel } from '../_utils/dashboardData'
import { CategoryBarChart } from './CategoryBarChart'
import { PlanComplianceTable } from './PlanComplianceTable'
import { Card } from './ReportCard'

const STATUS_SERIES: ChartSeries[] = [
  { key: 'Açık', fill: '#f87171' },
  { key: 'Devam Ediyor', fill: '#fbbf24' },
  { key: 'Kapalı', fill: '#34d399' },
]
const SCORE_SERIES: ChartSeries[] = [{ key: 'avg_total', name: 'Ort. Puan', fill: '#38bdf8' }]
const TEAM_SERIES: ChartSeries[] = [
  { key: 'avg_findings_per_audit', name: 'Ort. Bulgu / Denetim', fill: '#a78bfa' },
  { key: 'audit_count', name: 'Denetim Sayısı', fill: '#38bdf8' },
]

/** Reports 1, 2, 5, 6, 8 and 9: the two-column block. */
export function LocationCharts(props: { data: DashboardData; loading: boolean; exports: ReportExport }) {
  const { data, exports } = props
  const byType = pivotCounts(data.byLocationType, 'finding_type')
  const byStep = pivotCounts(data.byStepCode, 'step_code')
  const byStatus = pivotCounts(withStatusLabel(data.statusCounts), 'status_label')
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="Bölge / Bulgu Tipi Dağılımı" subtitle="Hangi bölgede hangi tip bulgular yoğun" {...exports.section('byLocationType')}>
        <CategoryBarChart loading={props.loading} title="Bölge / Bulgu Tipi Dağılımı" rows={byType.data} nameKey="name" series={coloredSeries(byType.columns)} stacked wholeNumbers />
      </Card>
      <Card title="Açık / Kapalı Bulgu Sayıları" subtitle="Bölge bazında durum dağılımı" {...exports.section('statusCounts')}>
        <CategoryBarChart loading={props.loading} title="Açık / Kapalı Bulgu Sayıları" rows={byStatus.data} nameKey="name" series={STATUS_SERIES} wholeNumbers />
      </Card>
      <Card title="Bölge Bazında Puanlar" subtitle="Ortalama toplam puan (hedef çizgisi 75)" {...exports.section('scoresByDepartment')}>
        <CategoryBarChart loading={props.loading} title="Bölge Bazında Puanlar" rows={data.scoresByDepartment} nameKey="department_name" series={SCORE_SERIES} target={75} />
      </Card>
      <Card title="Bölge / 5S Adımı Dağılımı" subtitle="Bulgular hangi S adımından çıkıyor" {...exports.section('byStepCode')}>
        <CategoryBarChart loading={props.loading} title="Bölge / 5S Adımı Dağılımı" rows={byStep.data} nameKey="name" series={coloredSeries(byStep.columns)} stacked wholeNumbers />
      </Card>
      <Card title="Denetim Başına Ortalama Bulgu" subtitle="Ekip bazında bulgu yoğunluğu" {...exports.section('findingsPerTeam')}>
        <CategoryBarChart loading={props.loading} title="Denetim Başına Ortalama Bulgu" rows={data.findingsPerTeam} nameKey="team_name" series={TEAM_SERIES} />
      </Card>
      <Card
        title="Denetim Planına Uyum"
        subtitle="Planlanan tarihi seçili aralıkta olan planların durumu ve katılım bilgisi"
        {...exports.section('planCompliance')}
      >
        <PlanComplianceTable rows={data.planCompliance} loading={props.loading} />
      </Card>
    </div>
  )
}
