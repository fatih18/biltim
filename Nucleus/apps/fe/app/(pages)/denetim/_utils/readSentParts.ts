import { BY_ID, readAllPages, type Condition, type ListRow, type PageStarter } from '@/app/_utils/readAllPages'
import { rowsOfAudits } from './readAuditFindings'
import type { SentParts } from './resumeSend'

const readRows = (start: PageStarter, filters: Condition[]): Promise<ListRow[]> =>
  new Promise((resolve, reject) => {
    readAllPages({ start, payload: { sort: BY_ID, filters }, onDone: resolve, onError: reject })
  })

/** The audit an interrupted save created, with its answers and its own findings; null when any of it cannot be read. */
export async function readSentParts(read: {
  startAudits: PageStarter | undefined
  startAnswers: PageStarter | undefined
  startFindings: PageStarter | undefined
  auditId: string
}): Promise<SentParts | null> {
  const { startAudits, startAnswers, startFindings } = read
  if (!startAudits || !startAnswers || !startFindings) return null
  const ofAudit: Condition[] = [{ field: 'audit_id', operator: 'eq', value: read.auditId }]
  try {
    const [audits, answers, findings] = await Promise.all([
      readRows(startAudits, [{ field: 'id', operator: 'eq', value: read.auditId }]),
      readRows(startAnswers, ofAudit),
      readRows(startFindings, ofAudit),
    ])
    const audit = audits.find((row) => row.id === read.auditId)
    if (!audit) return null
    return { audit, answers: rowsOfAudits(answers, [read.auditId]), findings: rowsOfAudits(findings, [read.auditId]) }
  } catch (err) {
    console.error('Interrupted send not read', err)
    return null
  }
}
