'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { downloadFile } from '@/app/_utils/downloadFile'
import { reportDownloadFailureMessage } from '../_utils/downloadFailureMessage'

const DASHBOARD_FILE = '/reports/dashboard.xlsx'

/** The Excel buttons: which file is on its way, and what each card asks for. */
export function useReportExport(dateFrom: string, dateTo: string) {
  const [exporting, setExporting] = useState<string | null>(null)

  const download = (section: string, path: string, query: Record<string, string>) => {
    setExporting(section)
    downloadFile(path, { ...query, date_from: dateFrom, date_to: dateTo }, 'rapor.xlsx')
      .then((result) => {
        // A toast, not the load-error state: that one replaces the whole dashboard.
        if (!result.ok) toast.error(reportDownloadFailureMessage(result.status, result.message))
      })
      .finally(() => setExporting(null))
  }

  return {
    exportingAll: exporting === 'all',
    exportAll: () => download('all', DASHBOARD_FILE, {}),
    /** The Excel button of one card. */
    section: (name: string) => ({
      onExport: () => download(name, DASHBOARD_FILE, { section: name }),
      exporting: exporting === name,
    }),
    /** Closed findings with at least one before AND one after photo, as the card shows. */
    beforeAfter: {
      onExport: () => download('closedFindings', '/reports/findings.xlsx', { status: 'closed', with_photos: '1' }),
      exporting: exporting === 'closedFindings',
    },
  }
}

export type ReportExport = ReturnType<typeof useReportExport>
