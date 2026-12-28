import { createHash } from 'node:crypto'
import { type Attributes, type ClaimRule, isForbiddenClaim, looksLikeNationalId, rulesHold, withoutForbidden } from './claimRules'
import type { ProfileSettings } from './settings'

export type Identity = { sub: string; email: string; name: string }
export type IdentityRefusal =
  | 'kurumsal_no_subject'
  | 'kurumsal_no_email'
  | 'kurumsal_email_not_verified'
  | 'kurumsal_claim_required'
  | 'kurumsal_identifier_tckn'

type Mapping = Pick<ProfileSettings, 'matchClaim' | 'matchDomain' | 'nameClaim' | 'requiredClaims' | 'requireVerifiedEmail'>
type Outcome = { ok: true; identity: Identity } | { ok: false; code: IdentityRefusal }

/** Keeps one environment's or provider's subject from ever being taken for another's. */
export function subjectNamespace(profile: Pick<ProfileSettings, 'id' | 'method'>, idpId: string): string {
  return createHash('sha256').update(`${profile.id}|${profile.method}|${idpId}`).digest('hex').slice(0, 16)
}

const ADDRESS = /^[^\s@]+@[^\s@]+$/
const LOCAL_PART = /^[^\s@]+$/

const first = (attributes: Attributes, name: string): string => (attributes[name]?.[0] ?? '').trim()

function firstOf(attributes: Attributes, names: string[]): string {
  for (const name of names) {
    const value = first(attributes, name)
    if (value !== '') return value
  }
  return ''
}

function emailFrom(attributes: Attributes, mapping: Mapping): string {
  const value = first(attributes, mapping.matchClaim).toLowerCase()
  if (ADDRESS.test(value)) return value
  if (mapping.matchDomain !== '' && LOCAL_PART.test(value)) return `${value}@${mapping.matchDomain}`
  return ''
}

function nameFrom(attributes: Attributes, nameClaim: string): string {
  if (nameClaim !== '') return first(attributes, nameClaim)
  const given = firstOf(attributes, ['given_name', 'givenName', 'firstName'])
  const family = firstOf(attributes, ['family_name', 'surname', 'lastName', 'sn'])
  if (given !== '' || family !== '') return `${given} ${family}`.trim()
  return firstOf(attributes, ['name', 'displayName', 'preferred_username'])
}

/** The national identity number is never kept: not by its shape, not by equalling the token's own claim. */
function isNationalId(value: string, attributes: Attributes): boolean {
  const text = value.trim()
  if (text === '') return false
  if (looksLikeNationalId(text)) return true
  for (const [name, values] of Object.entries(attributes)) {
    if (isForbiddenClaim(name) && values.some((candidate) => candidate.trim() === text)) return true
  }
  return false
}

/** Values a display name may come from: a user name can be the national identity number itself. */
function nameable(attributes: Attributes, all: Attributes): Attributes {
  const out: Attributes = {}
  for (const [name, values] of Object.entries(attributes)) {
    out[name] = values.filter((value) => !value.split(/\s+/).some((word) => isNationalId(word, all)))
  }
  return out
}

const holds = (attributes: Attributes, rules: ClaimRule[]): boolean => rulesHold(attributes, rules)

/** Nothing but the three returned values leaves this function. */
export function identityFrom(
  input: { subject: string; namespace: string; attributes: Attributes; emailVerified: boolean | null },
  mapping: Mapping,
): Outcome {
  const subject = input.subject.trim()
  if (subject === '') return { ok: false, code: 'kurumsal_no_subject' }
  if (isNationalId(subject, input.attributes)) return { ok: false, code: 'kurumsal_identifier_tckn' }
  const attributes = withoutForbidden(input.attributes)
  const email = emailFrom(attributes, mapping)
  if (email === '') return { ok: false, code: 'kurumsal_no_email' }
  if (isNationalId(email, input.attributes)) return { ok: false, code: 'kurumsal_identifier_tckn' }
  if (mapping.requireVerifiedEmail && input.emailVerified === false) {
    return { ok: false, code: 'kurumsal_email_not_verified' }
  }
  if (!holds(attributes, mapping.requiredClaims)) return { ok: false, code: 'kurumsal_claim_required' }
  const name = nameFrom(nameable(attributes, input.attributes), mapping.nameClaim)
  return { ok: true, identity: { sub: `${input.namespace}:${subject}`, email, name } }
}
