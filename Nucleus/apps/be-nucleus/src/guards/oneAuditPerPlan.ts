import type { Read } from './caller'

export const SECOND_AUDIT_MESSAGE =
  'Bu plan için bir denetim kaydı zaten açılmış; ikinci bir denetim gönderilemez. Gönderim yarıda kaldıysa denetimi gönderen kişi aynı cihazda planı açıp yeniden kaydetsin, kaldığı yerden devam eder. Olmazsa Merkez Ekibe bildirin; plan silinmesin.'

/** A period plan (Çeyrek) only groups its audits: it has no location of its own. */
export const PERIOD_PLAN_MESSAGE =
  'Bu kayıt bir dönem planı; denetim, dönemin altındaki lokasyon planlarından başlatılır.'

/**
 * A live audit of this plan that is not this very submission. The same
 * client_submission_id is left to the unique index: its 409 is how the offline
 * queue finds the audit an earlier attempt made and carries on with it. A
 * single finding's carrier row is not an audit.
 */
export async function planHasOtherAudit(read: Read, planId: string, submissionId: string): Promise<boolean> {
  const rows = await read(
    `select count(*)::int as n from main.five_s_audits
      where plan_id::text = $1 and coalesce(is_active, true)
        and coalesce(source, '') <> 'single_finding'
        and ($2::text = '' or lower(coalesce(client_submission_id::text, '')) <> lower($2::text))`,
    [planId, submissionId]
  )
  return Number(rows[0]?.n ?? 0) > 0
}
