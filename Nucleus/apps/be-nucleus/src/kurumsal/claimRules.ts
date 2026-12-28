/**
 * Claim and attribute helpers shared by both sign-in methods. A national identity number is never
 * selectable, never kept and never returned: its names are recognised here and dropped.
 */

export type ClaimValue = string | number | boolean | null | ClaimValue[] | { [key: string]: ClaimValue }
export type Claims = { [key: string]: ClaimValue }
export type Attributes = { [name: string]: string[] }
export type ClaimRule = { claim: string; value: string }

export const MAX_CLAIM_RULES = 10

const FORBIDDEN = new Set([
  'turkishcitizenshipnumber',
  'tckn',
  'tckimlik',
  'tckimlikno',
  'tckimlikid',
  'tcno',
  'tcknumber',
  'citizenshipnumber',
  'citizenshipno',
  'nationalid',
  'nationalidnumber',
  'nationalidentitynumber',
  'identitynumber',
  'turkishidentitynumber',
  'kimlikno',
])

const NATIONAL_ID = /^[0-9]{11}(@.*)?$/

/** Eleven digits, alone or as the local part of an address: the shape of a national identity number, whatever the claim is called. */
export const looksLikeNationalId = (value: string): boolean => NATIONAL_ID.test(value.trim())

const squash = (name: string): string => name.toLowerCase().replace(/[\s_-]+/g, '')

export function isForbiddenClaim(name: string): boolean {
  return FORBIDDEN.has(squash(name))
}

export function parseClaimRules(text: string): ClaimRule[] {
  const rules: ClaimRule[] = []
  for (const line of text.split(/\r?\n/)) {
    const at = line.indexOf('=')
    if (at < 0) continue
    const claim = line.slice(0, at).trim()
    const value = line.slice(at + 1).trim()
    if (claim === '' || value === '' || isForbiddenClaim(claim)) continue
    rules.push({ claim, value })
    if (rules.length === MAX_CLAIM_RULES) break
  }
  return rules
}

function scalarText(value: ClaimValue): string | null {
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return null
}

export function attributesFromClaims(claims: Claims): Attributes {
  const out: Attributes = {}
  for (const [name, value] of Object.entries(claims)) {
    if (isForbiddenClaim(name)) continue
    if (Array.isArray(value)) {
      const members = value.map(scalarText).filter((member): member is string => member !== null)
      if (members.length > 0) out[name] = members
      continue
    }
    const single = scalarText(value)
    if (single !== null) out[name] = [single]
  }
  return out
}

export function withoutForbidden(attributes: Attributes): Attributes {
  const out: Attributes = {}
  for (const [name, values] of Object.entries(attributes)) {
    if (!isForbiddenClaim(name)) out[name] = values
  }
  return out
}

export function hasForbiddenClaim(names: string[]): boolean {
  return names.some(isForbiddenClaim)
}

export function rulesHold(attributes: Attributes, rules: ClaimRule[]): boolean {
  return rules.every((rule) => (attributes[rule.claim] ?? []).some((value) => value.trim() === rule.value.trim()))
}

const MAX_DEPTH = 6

/** True when a national-identity claim, or a value shaped like one, sits anywhere in the document. Decides whether the id_token may be kept. */
export function carriesNationalId(value: ClaimValue, depth = 0): boolean {
  if (depth > MAX_DEPTH || value === null) return false
  if (typeof value !== 'object') return looksLikeNationalId(String(value))
  if (Array.isArray(value)) return value.some((member) => carriesNationalId(member, depth + 1))
  return Object.entries(value).some(([name, member]) => isForbiddenClaim(name) || carriesNationalId(member, depth + 1))
}
