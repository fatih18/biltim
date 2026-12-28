import { isContentManagerCoreTeam, normalizeRoleName } from '../routeAccess'

/**
 * Where a bell notification leads. The backend writes the plan or finding id
 * into `source` as `<prefix>:<id>` (`plan-created:<id>`, `plan-completed:<id>`,
 * `plan:<id>` for a rejection); `entity_id` is the fallback when a writer sets it.
 */
export type NotificationLike = {
  type?: string
  source?: string | null
  entity_name?: string | null
  entity_id?: string | null
}

export type NotificationTarget = { href: string; label: string }

/**
 * What the signed-in account may open, so a button never leads to a refusal.
 * `opensAuditDirectly`: an auditor-only account starts audits from the home
 * list anyway, so a new plan opens its audit form; everyone else is shown the
 * plan on the home page (the bell does not know whose team the plan is).
 */
export type TargetAccess = { opensAuditDirectly: boolean; canSeeFindings: boolean }

const SOURCE_ID = /^[a-z][a-z0-9_-]*:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i

/** The seven events of this app, by the prefix the backend gives `source` (planEvents/types.ts, notices/types.ts, routes/planReview.ts). */
const KIND_BY_PREFIX: ReadonlyArray<readonly [prefix: string, kind: string]> = [
  ['plan-created', 'plan_created'],
  ['plan-completed', 'plan_completed'],
  ['plan-date', 'plan_date_changed'],
  ['audit-submitted', 'audit_submitted'],
  ['audit-edited', 'audit_edited'],
  ['single-finding', 'single_finding_created'],
  ['plan', 'audit_rejected'],
]

/**
 * Which event a notification tells. Read from `source`, not from `type`: the notification API
 * answers only its own three types and turns every other one into `system`, so on the screen
 * `type` never names our event (that hid every button). `type` is the fallback.
 * A prefix may carry a variant (`plan-date-20261230-1798…`).
 */
export function notificationKind(item: NotificationLike): string | undefined {
  const source = item.source ?? ''
  const prefix = SOURCE_ID.test(source) ? source.slice(0, source.lastIndexOf(':')).toLowerCase() : ''
  const known = KIND_BY_PREFIX.find(([name]) => prefix === name || (name !== 'plan' && prefix.startsWith(`${name}-`)))
  return known?.[1] ?? item.type
}

/** The record id a notification names, or null. */
export function notificationRecordId(item: NotificationLike): string | null {
  const fromSource = SOURCE_ID.exec(item.source ?? '')?.[1]
  if (fromSource) return fromSource.toLowerCase()
  const entityId = item.entity_id?.trim()
  return entityId ? entityId : null
}

/** An auditor-only account starts audits from home; field managers and managers read plans and findings. */
export function targetAccessFor(roleNames: readonly string[], isGod: boolean): TargetAccess {
  const names = roleNames.map(normalizeRoleName)
  const isAuditorOnly =
    names.some((n) => n === 'auditor' || n === 'denetçi') &&
    !names.some((n) => n === 'super admin' || n === 'godmin' || n === 'manager' || n === 'field manager' || isContentManagerCoreTeam([n]))
  return { opensAuditDirectly: isAuditorOnly && !isGod, canSeeFindings: isGod || !isAuditorOnly }
}

type HomeTabKey = 'upcoming' | 'approval' | 'completed'

const HOME_TAB_LABEL: Record<HomeTabKey, string> = {
  upcoming: 'Planlarda göster',
  approval: 'Onay bekleyenlerde göster',
  completed: 'Tamamlananlarda göster',
}

/** The home page on `tab`, with the plan to scroll to and highlight when the notification names one. */
/** The target address with a per-click marker, so the same notification opened twice is two navigations. In-app paths only. */
export function withOpenNonce(href: string, nonce: number): string {
  if (!href.startsWith("/?")) return href;
  return `${href}&n=${nonce}`;
}

function homeTarget(tab: HomeTabKey, id: string | null, label: string = HOME_TAB_LABEL[tab]): NotificationTarget {
  const params = new URLSearchParams({ tab })
  if (id) params.set('planId', id)
  return { href: `/?${params.toString()}`, label }
}

/**
 * The button for a notification, or null when it has none (unknown type, or nothing to open).
 * The tab is the one the plan sits on when the event happens: a new, moved or rejected plan is
 * still open (upcoming), a submitted or edited audit waits for approval, an approved one is completed.
 */
export function notificationTarget(item: NotificationLike, access: TargetAccess): NotificationTarget | null {
  const id = notificationRecordId(item)
  switch (notificationKind(item)) {
    case 'plan_created':
      if (id && access.opensAuditDirectly) {
        return { href: `/denetim?planId=${encodeURIComponent(id)}`, label: 'Denetimi aç' }
      }
      return homeTarget('upcoming', id, 'Ana sayfada göster')
    case 'audit_submitted':
    case 'audit_edited':
      return homeTarget('approval', id)
    case 'plan_completed':
      return homeTarget('completed', id)
    case 'audit_rejected':
    case 'plan_date_changed':
      return homeTarget('upcoming', id)
    case 'single_finding_created':
      return access.canSeeFindings ? { href: '/bulgular', label: 'Bulgulara git' } : null
    default:
      return null
  }
}
