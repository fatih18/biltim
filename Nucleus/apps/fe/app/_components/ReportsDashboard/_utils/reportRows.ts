/** The rows of /reports/dashboard the cards read, and the words its Excel prints for them (routes/excel.ts). */

export type OverdueRow = {
  id: string
  finding_no: number | null
  status: string
  location_name: string | null
  finding_type: string | null
  action_to_take: string | null
  due_date: string
  overdue_days: number
  responsible_name: string | null
  /** Late findings before the screen's row cap. */
  overdue_total: number
}

export type PlanRow = {
  status: string
  count: number
  auditor_attended: number
  field_manager_attended: number
  field_manager_missed: number
}

export type MapRow = {
  id: string
  name: string
  map_x: string | number | null
  map_y: string | number | null
  total_findings: number
  open_findings: number
  avg_close_days: string | number | null
}

const STATUS_TR: Record<string, string> = {
  open: 'Açık',
  in_progress: 'Devam Ediyor',
  closed: 'Kapalı',
  planned: 'Planlandı',
  pending_approval: 'Onay Bekliyor',
  rejected: 'Düzeltme Bekliyor',
  completed: 'Tamamlandı',
  cancelled: 'İptal',
}

export const reportStatusTr = (status: string) => STATUS_TR[status] ?? status

/** How many findings are late, also past the rows the screen was sent. */
export function overdueTotal(rows: readonly OverdueRow[]): number {
  return rows[0]?.overdue_total ?? rows.length
}

/** Said above a cut list; null when the list is whole. */
export function overdueCutNote(rows: readonly OverdueRow[]): string | null {
  const total = overdueTotal(rows)
  return total > rows.length
    ? `Toplam ${total} bulgunun ilk ${rows.length} satırı gösteriliyor. Tamamı Excel dosyasında.`
    : null
}
