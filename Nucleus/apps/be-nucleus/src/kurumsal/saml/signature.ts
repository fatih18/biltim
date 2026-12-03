// Enveloped XML signature verification (RSA PKCS#1 v1.5, exclusive C14N).
// Only certificates supplied by the caller are trusted; KeyInfo is never read.
import { createHash, timingSafeEqual, verify, X509Certificate } from 'node:crypto'
import { canonicalize } from './c14n'
import { attr, children, descendants, firstChild, textOf } from './dom'
import { fail, NS, type SamlFailure } from './types'
import type { XmlElement } from './xml'

const ENVELOPED = 'http://www.w3.org/2000/09/xmldsig#enveloped-signature'
const SIGNATURE_HASH: { [alg: string]: string } = {
  'http://www.w3.org/2001/04/xmldsig-more#rsa-sha256': 'sha256',
  'http://www.w3.org/2001/04/xmldsig-more#rsa-sha384': 'sha384',
  'http://www.w3.org/2001/04/xmldsig-more#rsa-sha512': 'sha512',
}
const DIGEST_HASH: { [alg: string]: string } = {
  'http://www.w3.org/2001/04/xmlenc#sha256': 'sha256',
  'http://www.w3.org/2001/04/xmldsig-more#sha384': 'sha384',
  'http://www.w3.org/2001/04/xmlenc#sha512': 'sha512',
}

function lookupAlgorithm(table: { [alg: string]: string }, alg: string | undefined): string | undefined {
  return alg !== undefined && Object.hasOwn(table, alg) ? table[alg] : undefined
}

function prefixList(element: XmlElement | undefined): string[] {
  const inclusive = element === undefined ? undefined : firstChild(element, NS.excC14n, 'InclusiveNamespaces')
  const list = inclusive === undefined ? undefined : attr(inclusive, 'PrefixList')
  return list === undefined ? [] : list.split(/[ \t\r\n]+/).filter((p) => p !== '')
}

function occurrences(root: XmlElement, id: string): number {
  let count = 0
  for (const node of [root, ...descendants(root)]) {
    for (const a of node.attrs) if (a.ns === '' && /^(ID|Id|id)$/.test(a.local) && a.value === id) count++
  }
  return count
}

function decodeBase64(text: string): Buffer {
  return Buffer.from(text.replace(/\s+/g, ''), 'base64')
}

function keyOf(certificate: string) {
  try {
    const key = new X509Certificate(Buffer.from(certificate, 'base64')).publicKey
    if (key.asymmetricKeyType !== 'rsa') return undefined
    const bits = key.asymmetricKeyDetails?.modulusLength
    return bits !== undefined && bits < 2048 ? undefined : key
  } catch {
    return undefined
  }
}

type Parts = {
  signedInfo: XmlElement
  signatureValue: string
  canonPrefixes: string[]
  signatureHash: string
  digestHash: string
  digestValue: string
  transformPrefixes: string[]
}

function readParts(element: XmlElement, signature: XmlElement, root: XmlElement): Parts | SamlFailure {
  const infos = children(signature, NS.dsig, 'SignedInfo')
  const values = children(signature, NS.dsig, 'SignatureValue')
  const signedInfo = infos[0]
  const valueElement = values[0]
  if (infos.length !== 1 || values.length !== 1 || signedInfo === undefined || valueElement === undefined) {
    return fail('saml_signature', 'signature structure invalid')
  }
  const canon = children(signedInfo, NS.dsig, 'CanonicalizationMethod')
  const method = children(signedInfo, NS.dsig, 'SignatureMethod')
  const canonElement = canon[0]
  if (canon.length !== 1 || method.length !== 1 || canonElement === undefined || method[0] === undefined) {
    return fail('saml_signature', 'SignedInfo structure invalid')
  }
  const signatureHash = lookupAlgorithm(SIGNATURE_HASH, attr(method[0], 'Algorithm'))
  if (attr(canonElement, 'Algorithm') !== NS.excC14n || signatureHash === undefined) {
    return fail('saml_signature_algorithm', 'signature algorithm not allowed')
  }
  const references = children(signedInfo, NS.dsig, 'Reference')
  const reference = references[0]
  const id = attr(element, 'ID')
  if (references.length !== 1 || reference === undefined) return fail('saml_signature', 'exactly one Reference required')
  if (id === undefined || id === '' || attr(reference, 'URI') !== `#${id}`) return fail('saml_signature', 'Reference does not name the element')
  if (occurrences(root, id) !== 1) return fail('saml_signature', 'ID is not unique')
  const transforms = children(reference, NS.dsig, 'Transforms')
  const list = transforms[0] === undefined ? [] : children(transforms[0], NS.dsig, 'Transform')
  const algs = list.map((t) => attr(t, 'Algorithm'))
  const exc = list.find((t) => attr(t, 'Algorithm') === NS.excC14n)
  if (transforms.length !== 1 || algs.length !== 2 || algs[0] !== ENVELOPED || algs[1] !== NS.excC14n) {
    return fail('saml_signature_algorithm', 'transforms not allowed')
  }
  const digestMethod = children(reference, NS.dsig, 'DigestMethod')
  const digestValue = children(reference, NS.dsig, 'DigestValue')
  const digestHash = lookupAlgorithm(DIGEST_HASH, digestMethod[0] === undefined ? undefined : attr(digestMethod[0], 'Algorithm'))
  if (digestMethod.length !== 1 || digestValue.length !== 1 || digestValue[0] === undefined) return fail('saml_signature', 'digest structure invalid')
  if (digestHash === undefined) return fail('saml_signature_algorithm', 'digest algorithm not allowed')
  return {
    signedInfo,
    signatureValue: textOf(valueElement),
    canonPrefixes: prefixList(canonElement),
    signatureHash,
    digestHash,
    digestValue: textOf(digestValue[0]),
    transformPrefixes: prefixList(exc),
  }
}

export function verifyEnvelopedSignature(element: XmlElement, root: XmlElement, certificates: string[]): { ok: true } | SamlFailure {
  const signatures = children(element, NS.dsig, 'Signature')
  const signature = signatures[0]
  if (signatures.length !== 1 || signature === undefined) return fail('saml_signature_missing', 'signature not found')
  const parts = readParts(element, signature, root)
  if ('ok' in parts) return parts
  const canonical = canonicalize(element, { omit: signature, inclusivePrefixes: parts.transformPrefixes })
  const actual = createHash(parts.digestHash).update(canonical, 'utf8').digest()
  const expected = decodeBase64(parts.digestValue)
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return fail('saml_signature', 'digest mismatch')
  const signed = Buffer.from(canonicalize(parts.signedInfo, { inclusivePrefixes: parts.canonPrefixes }), 'utf8')
  const value = decodeBase64(parts.signatureValue)
  for (const certificate of certificates) {
    const key = keyOf(certificate)
    if (key !== undefined && verify(parts.signatureHash, signed, key, value)) return { ok: true }
  }
  return fail('saml_signature', 'signature does not verify')
}
