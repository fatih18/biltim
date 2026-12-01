import type { EmailPayload } from 'nucleus-core-ts'
import { MAIL_RETRY_MINUTES, type MailContent } from './types'

/**
 * One message, the audience in bcc. People who are mailed together do not need
 * each other's addresses, and a mail leaves the building (nucleus's own advice
 * for a broadcast). `to` holds the sender's own box; if the provider reports
 * none, the first recipient takes its place.
 */
export function envelope(sender: string, recipients: string[], content: MailContent): EmailPayload {
  const to = sender || recipients[0] || ''
  const bcc = sender ? recipients : recipients.slice(1)
  return { to, ...(bcc.length > 0 ? { bcc } : {}), subject: content.subject, text: content.text, html: content.html }
}

/** Gives `work` `ms` milliseconds; a late answer is a failure, and what it eventually does is not waited for. */
export function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`e-posta sağlayıcısı ${Math.round(ms / 1000)} saniyede yanıt vermedi`)), ms)
  })
  return Promise.race([work, late]).finally(() => clearTimeout(timer))
}

/** How long to leave a plan alone after its `attempts`-th failure; the last attempt is not followed by one. */
export function retryDelayMs(attempts: number): number {
  const minutes = MAIL_RETRY_MINUTES[Math.min(Math.max(attempts, 1), MAIL_RETRY_MINUTES.length) - 1] ?? 0
  return minutes * 60_000
}

