import { type AdminDeps, type AdminOutcome, done, gate, profileFor } from './adminDeps'
import { idpView, insecureKeys } from './adminView'
import { resolveEndpoints } from './oidc/discovery'
import { countSigningKeys } from './oidc/jwt'
import { MAX_BODY_BYTES, fetchCapped } from './oidc/safeFetch'
import { certificateFingerprints, parseIdpMetadata } from './saml/metadata'

export type TestForm = { profile?: string; issuer?: string; authorizationUrl?: string; tokenUrl?: string; jwksUrl?: string }

const blank = { mode: 'discovery', issuer: '', authorizationEndpoint: '', tokenEndpoint: '', jwksUri: '', endSessionEndpoint: '', entityId: '', ssoUrl: '', fingerprints: [] }

/** SAML: the stored metadata is read and shown; the real check is a sign-in. */
function samlTest(profileId: string, view: ReturnType<typeof idpView>, insecure: string[]): AdminOutcome {
  const base = { ...blank, method: 'saml', insecure, signingKeys: 0, profile: profileId }
  if (!view) return done({ ...base, ok: false, code: 'saml_metadata', detail: 'no IdP metadata is stored for this environment' })
  if (!view.ok) return done({ ...base, ok: false, code: view.code, detail: 'the stored IdP metadata cannot be read' })
  return done({ ...base, ok: true, code: 'ok', detail: 'the stored IdP metadata was read', entityId: view.entityId, ssoUrl: view.ssoUrl, fingerprints: view.fingerprints })
}

/** OIDC: discovery, then the signing keys. A typed, not yet saved value wins over the stored one. A failed test is still a 200. */
export async function kurumsalTest(userId: string | null, form: TestForm | undefined, deps: AdminDeps): Promise<AdminOutcome> {
  const checked = await gate(userId, deps.read, true)
  if ('refusal' in checked) return checked.refusal
  const profile = profileFor(await deps.readStore(), form?.profile)
  const insecure = insecureKeys(profile)
  if (profile.method === 'saml') return samlTest(profile.id, idpView(profile), insecure)
  const pick = (typed: string | undefined, stored: string): string => (typed?.trim() ? typed.trim() : stored)
  const resolved = await resolveEndpoints(
    {
      issuer: pick(form?.issuer, profile.issuer),
      overrides: {
        authorizationUrl: pick(form?.authorizationUrl, profile.authorizationUrl),
        tokenUrl: pick(form?.tokenUrl, profile.tokenUrl),
        jwksUrl: pick(form?.jwksUrl, profile.jwksUrl),
      },
    },
    deps.fetcher,
  )
  const base = { ...blank, method: 'oidc', insecure, profile: profile.id }
  if (!resolved.ok) return done({ ...base, ok: false, code: resolved.code, detail: resolved.detail, signingKeys: 0 })
  const found = { ...base, ...resolved.endpoints }
  const keys = await countSigningKeys(found.jwksUri, deps.fetcher)
  if (!keys.ok) return done({ ...found, ok: false, code: keys.code, detail: keys.detail, signingKeys: 0 })
  if (keys.count < 1) return done({ ...found, ok: false, code: 'jwks_invalid', detail: 'the key set holds no RSA signing key', signingKeys: 0 })
  return done({ ...found, ok: true, code: 'ok', detail: `${keys.count} signing key(s) found`, signingKeys: keys.count })
}

export type MetadataForm = { xml?: string; url?: string }

const nothing = { xml: '', entityId: '', ssoUrl: '', fingerprints: [] }
const failed = (code: string, detail: string): AdminOutcome => done({ ...nothing, ok: false, code, detail })

/** Reads pasted (or fetched) IdP metadata and shows what it holds. Stores nothing; saving is the screen's next call. */
export async function kurumsalIdpMetadata(userId: string | null, form: MetadataForm | undefined, deps: AdminDeps): Promise<AdminOutcome> {
  const checked = await gate(userId, deps.read, true)
  if ('refusal' in checked) return checked.refusal
  let xml = (form?.xml ?? '').trim()
  const url = (form?.url ?? '').trim()
  if (xml === '' && url === '') return failed('empty', 'neither metadata text nor an address was given')
  if (xml === '') {
    const result = await fetchCapped(deps.fetcher, url, { headers: { Accept: 'application/samlmetadata+xml, application/xml, text/xml' } })
    if (!result.ok) return failed(result.reason === 'too_large' ? 'too_large' : 'fetch_failed', 'the address could not be read')
    if (result.status < 200 || result.status >= 300) return failed('fetch_failed', `the address answered HTTP ${result.status}`)
    xml = result.text.trim()
  }
  if (Buffer.byteLength(xml, 'utf8') > MAX_BODY_BYTES) return failed('too_large', 'the metadata is too large')
  const parsed = parseIdpMetadata(xml)
  if (!parsed.ok) return failed(parsed.code === 'saml_xml' ? 'saml_xml' : 'saml_metadata', parsed.detail)
  const { idp } = parsed
  return done({ ok: true, code: 'ok', detail: 'the metadata was read', xml, entityId: idp.entityId, ssoUrl: idp.ssoRedirectUrl, fingerprints: certificateFingerprints(idp) })
}
