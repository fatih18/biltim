import { dayTr } from '../routes/auditReport'
import type { TeamPerson } from './recipients'
import { compose, headline, scoreLine } from './texts'
import type { MailContent } from './types'

/**
 * The words of the four events beyond the two original plan mails, in
 * Turkish. The bell shows the same words minus greeting, introduction and
 * footer (`notices/texts.ts`), so everything a reader needs is in the facts.
 */

const teamLine = (team: TeamPerson[]): string => team.map((p) => (p.leader ? `${p.name} (ekip lideri)` : p.name)).join(', ')

const day = (value: string): string => (value ? dayTr(value) : '')

export type DateChangedInfo = {
  title: string
  period: string
  location: string
  /** `YYYY-MM-DD`, or ''. */
  oldDay: string
  newDay: string
  team: TeamPerson[]
  appUrl: string | null
}

/** Event 2: a plan's date changed. */
export function buildDateChanged(info: DateChangedInfo): MailContent {
  const head = headline(info.location, info.newDay)
  return compose({
    subject: head ? `5S denetim tarihi değişti: ${head}` : '5S denetim tarihi değişti',
    intro: `${info.location ? `${info.location} lokasyonu için planlanan` : 'Planlanan'} 5S denetiminin tarihi değiştirildi.`,
    facts: [
      ['Plan', info.title],
      ['Dönem', info.period],
      ['Lokasyon', info.location],
      ['Önceki tarih', day(info.oldDay)],
      ['Yeni tarih', day(info.newDay)],
      ['Denetim ekibi', teamLine(info.team)],
    ],
    notes: [],
    appUrl: info.appUrl,
  })
}

export type AuditEventInfo = {
  period: string
  location: string
  /** The audit's day (or the plan's), `YYYY-MM-DD`, or ''. */
  day: string
  score: number | null
  target: number | null
  team: TeamPerson[]
  appUrl: string | null
}

function auditFacts(info: AuditEventInfo): Array<[string, string]> {
  return [
    ['Dönem', info.period],
    ['Lokasyon', info.location],
    ['Denetim tarihi', day(info.day)],
    ['Denetim puanı', scoreLine(info.score, info.target)],
    ['Denetim ekibi', teamLine(info.team)],
  ]
}

/** Event 4: the auditors finished and sent the audit for approval. */
export function buildSubmitted(info: AuditEventInfo): MailContent {
  const head = headline(info.location, info.day)
  return compose({
    subject: head ? `5S denetimi onayınızı bekliyor: ${head}` : '5S denetimi onayınızı bekliyor',
    intro: `${info.location ? `${info.location} lokasyonunun` : 'Bir'} 5S denetimi denetim ekibi tarafından tamamlandı ve kapatma onayı için Merkez Ekip'e gönderildi.`,
    facts: auditFacts(info),
    notes: ['Denetimi inceleyip onaylayabilir ya da düzeltmesi için ekibe geri gönderebilirsiniz.'],
    appUrl: info.appUrl,
  })
}

/** Event 5: an audit waiting for approval was edited. */
export function buildEdited(info: AuditEventInfo): MailContent {
  const head = headline(info.location, info.day)
  return compose({
    subject: head ? `Onaydaki 5S denetimi düzenlendi: ${head}` : 'Onaydaki 5S denetimi düzenlendi',
    intro: `${info.location ? `${info.location} lokasyonunun` : 'Bir'} onay bekleyen 5S denetiminde değişiklik yapıldı; puan ve cevaplar güncellenmiş olabilir.`,
    facts: auditFacts(info),
    notes: ['Denetim hâlâ Merkez Ekip onayını bekliyor.'],
    appUrl: info.appUrl,
  })
}

export type SingleFindingInfo = {
  findingNo: string
  location: string
  findingType: string
  description: string
  /** `YYYY-MM-DD`, or ''. */
  day: string
  auditor: string
  appUrl: string | null
}

const clip = (value: string, max: number): string => (value.length <= max ? value : `${value.slice(0, max - 1)}…`)

/** Event 6: a single finding was raised outside a planned audit. */
export function buildSingleFinding(info: SingleFindingInfo): MailContent {
  const head = [info.location, info.findingNo ? `#${info.findingNo}` : ''].filter(Boolean).join(' - ')
  return compose({
    subject: head ? `Yeni tekil bulgu: ${head}` : 'Yeni tekil bulgu',
    intro: `${info.location ? `${info.location} lokasyonunda` : 'Bir lokasyonda'} planlı bir denetimin dışında tekil bulgu açıldı.`,
    facts: [
      ['Bulgu no', info.findingNo],
      ['Lokasyon', info.location],
      ['Bulgu türü', info.findingType],
      ['Açıklama', clip(info.description, 300)],
      ['Tarih', day(info.day)],
      ['Bulguyu açan', info.auditor],
    ],
    notes: ['Bulguyu Bulgular sayfasında görebilirsiniz.'],
    appUrl: info.appUrl,
  })
}
