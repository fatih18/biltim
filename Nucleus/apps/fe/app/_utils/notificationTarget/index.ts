import { normalizeRoleName } from '../routeAccess'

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

/** What the signed-in account may open, so a button never leads to a refusal. */
export type TargetAccess = { canStartAudit: boolean; canSeeFindings: boolean }

const SOURCE_ID = /^[a-z][a-z0-9_-]*:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i
const AUDIT_ROLES = ['auditor', 'denetçi', 'super admin', 'content manager core team']

/** The record id a notification names, or null. */
export function notificationRecordId(item: NotificationLike): string | null {
  const fromSource = SOURCE_ID.exec(item.source ?? '')?.[1]
  if (fromSource) return fromSource.toLowerCase()
  const entityId = item.entity_id?.trim()
  return entityId ? entityId : null
}

/** Field managers and managers read plans; auditors and the central team start audits. */
export function targetAccessFor(roleNames: readonly string[], isGod: boolean): TargetAccess {
  const names = roleNames.map(normalizeRoleName)
  const isAuditorOnly =
    names.some((n) => n === 'auditor' || n === 'denetçi') &&
    !names.some((n) => n === 'super admin' || n === 'godmin' || n === 'manager' || n === 'field manager' || n.includes('core team'))
  return {
    canStartAudit: isGod || names.some((n) => AUDIT_ROLES.includes(n) || n.includes('core team')),
    canSeeFindings: isGod || !isAuditorOnly,
  }
}

const HOME: NotificationTarget = { href: '/', label: 'Ana sayfada aç' }

/** The button for a notification, or null when it has none (unknown type, or nothing to open). */
export function notificationTarget(item: NotificationLike, access: TargetAccess): NotificationTarget | null {
  const id = notificationRecordId(item)
  switch (item.type) {
    case 'plan_created':
      if (id && access.canStartAudit) {
        return { href: `/denetim?planId=${encodeURIComponent(id)}`, label: 'Denetimi aç' }
      }
      return HOME
    case 'audit_submitted':
      return { href: '/', label: 'Onay bekleyenleri aç' }
    case 'plan_completed':
    case 'audit_rejected':
    case 'plan_date_changed':
    case 'audit_edited':
      return HOME
    case 'single_finding_created':
      return access.canSeeFindings ? { href: '/bulgular', label: 'Bulgulara git' } : null
    default:
      return null
  }
}
