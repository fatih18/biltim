// Strict subset XML reader: elements, attributes, text, predefined entities and
// numeric character references. Everything else is refused (no DTD, comment,
// CDATA, processing instruction after the declaration).
import { fail, NS, type SamlFailure } from './types'

export type XmlAttribute = { name: string; prefix: string; local: string; ns: string; value: string }
export type XmlNamespaceDecl = { prefix: string; uri: string }
export type XmlNode = XmlElement | string
export type XmlElement = {
  name: string
  prefix: string
  local: string
  ns: string
  /** Attributes without namespace declarations. */
  attrs: XmlAttribute[]
  /** Declarations written on this element; prefix '' is the default namespace. */
  nsDecls: XmlNamespaceDecl[]
  children: XmlNode[]
  parent: XmlElement | undefined
}

const MAX_CHARS = 256 * 1024
const MAX_DEPTH = 64
const NAME = /^[A-Za-z_\u0080-￿][A-Za-z0-9_.\u0080-￿-]*(:[A-Za-z_\u0080-￿][A-Za-z0-9_.\u0080-￿-]*)?/
const SPACE = /[ \t\r\n]/
const ENTITIES: { [name: string]: string } = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }

class XmlError extends Error {}

function bad(detail: string): never {
  throw new XmlError(detail)
}

function decode(raw: string): string {
  if (!raw.includes('&')) return raw
  let out = ''
  let i = 0
  while (i < raw.length) {
    const amp = raw.indexOf('&', i)
    if (amp < 0) return out + raw.slice(i)
    out += raw.slice(i, amp)
    const semi = raw.indexOf(';', amp)
    if (semi < 0) bad('bad entity')
    const body = raw.slice(amp + 1, semi)
    const named = ENTITIES[body]
    if (named !== undefined && Object.hasOwn(ENTITIES, body)) out += named
    else if (/^#[0-9]{1,7}$/.test(body) || /^#x[0-9A-Fa-f]{1,6}$/.test(body)) {
      const code = body.startsWith('#x') ? Number.parseInt(body.slice(2), 16) : Number.parseInt(body.slice(1), 10)
      const valid = code === 9 || code === 10 || code === 13 || (code >= 32 && code <= 0x10ffff && code !== 0xfffe && code !== 0xffff && (code < 0xd800 || code > 0xdfff))
      if (!valid) bad('bad character reference')
      out += String.fromCodePoint(code)
    } else bad('undeclared entity')
    i = semi + 1
  }
  return out
}

function lookup(element: XmlElement | undefined, prefix: string): string | undefined {
  if (prefix === 'xml') return NS.xml
  for (let node = element; node !== undefined; node = node.parent) {
    const hit = node.nsDecls.find((d) => d.prefix === prefix)
    if (hit !== undefined) return hit.uri
  }
  return prefix === '' ? '' : undefined
}

function split(name: string): { prefix: string; local: string } {
  const at = name.indexOf(':')
  return at < 0 ? { prefix: '', local: name } : { prefix: name.slice(0, at), local: name.slice(at + 1) }
}

type RawAttr = { name: string; value: string }

function buildElement(name: string, raw: RawAttr[], parent: XmlElement | undefined): XmlElement {
  const element: XmlElement = { name, prefix: '', local: '', ns: '', attrs: [], nsDecls: [], children: [], parent }
  for (const { name: attrName, value } of raw) {
    if (attrName === 'xmlns' || attrName.startsWith('xmlns:')) {
      const prefix = attrName === 'xmlns' ? '' : attrName.slice(6)
      if (prefix === 'xmlns' || prefix === 'xml' || (prefix !== '' && value === '')) bad('bad namespace declaration')
      element.nsDecls.push({ prefix, uri: value })
    }
  }
  const parts = split(name)
  element.prefix = parts.prefix
  element.local = parts.local
  const ns = lookup(element, parts.prefix)
  if (ns === undefined) bad('unbound prefix')
  element.ns = ns
  const seen = new Set<string>()
  for (const { name: attrName, value } of raw) {
    if (attrName === 'xmlns' || attrName.startsWith('xmlns:')) continue
    const a = split(attrName)
    const attrNs = a.prefix === '' ? '' : lookup(element, a.prefix)
    if (attrNs === undefined) bad('unbound prefix')
    const key = `${attrNs}\u0000${a.local}`
    if (seen.has(key)) bad('duplicate attribute')
    seen.add(key)
    element.attrs.push({ name: attrName, prefix: a.prefix, local: a.local, ns: attrNs, value })
  }
  if (new Set(element.nsDecls.map((d) => d.prefix)).size !== element.nsDecls.length) bad('duplicate attribute')
  return element
}

function run(text: string): XmlElement {
  if (text.length > MAX_CHARS) bad('input too large')
  const src = text.replace(/\r\n?/g, '\n')
  let pos = 0
  if (src.startsWith('<?xml') && SPACE.test(src.charAt(5))) {
    const end = src.indexOf('?>')
    if (end < 0 || !/^[A-Za-z0-9 \t\n="'._:-]*$/.test(src.slice(5, end))) bad('bad declaration')
    pos = end + 2
  }
  let root: XmlElement | undefined
  let current: XmlElement | undefined
  let depth = 0
  const skipSpace = () => {
    while (pos < src.length && SPACE.test(src.charAt(pos))) pos++
  }
  while (pos < src.length) {
    if (src.charAt(pos) !== '<') {
      const next = src.indexOf('<', pos)
      const raw = src.slice(pos, next < 0 ? src.length : next)
      pos += raw.length
      if (current === undefined) {
        if (raw.trim() !== '') bad('text outside root')
      } else current.children.push(decode(raw))
      continue
    }
    const marker = src.charAt(pos + 1)
    if (marker === '!' || marker === '?') bad('forbidden construct')
    if (marker === '/') {
      const m = NAME.exec(src.slice(pos + 2))
      if (m === null || current === undefined || m[0] !== current.name) bad('mismatched tag')
      pos += 2 + m[0].length
      skipSpace()
      if (src.charAt(pos) !== '>') bad('bad end tag')
      pos++
      current = current.parent
      depth--
      continue
    }
    if (current === undefined && root !== undefined) bad('content after root')
    const m = NAME.exec(src.slice(pos + 1))
    if (m === null) bad('bad start tag')
    pos += 1 + m[0].length
    const raw: RawAttr[] = []
    let selfClosing = false
    for (;;) {
      const before = pos
      skipSpace()
      const c = src.charAt(pos)
      if (c === '>') {
        pos++
        break
      }
      if (c === '/' && src.charAt(pos + 1) === '>') {
        pos += 2
        selfClosing = true
        break
      }
      if (pos === before) bad('bad start tag')
      const an = NAME.exec(src.slice(pos))
      if (an === null) bad('bad attribute')
      pos += an[0].length
      skipSpace()
      if (src.charAt(pos) !== '=') bad('bad attribute')
      pos++
      skipSpace()
      const quote = src.charAt(pos)
      if (quote !== '"' && quote !== "'") bad('bad attribute')
      const close = src.indexOf(quote, pos + 1)
      if (close < 0) bad('unclosed attribute')
      const value = src.slice(pos + 1, close)
      if (value.includes('<')) bad('bad attribute')
      raw.push({ name: an[0], value: decode(value.replace(/[\n\t]/g, ' ')) })
      pos = close + 1
    }
    depth++
    if (depth > MAX_DEPTH) bad('nesting too deep')
    const element = buildElement(m[0], raw, current)
    if (current === undefined) root = element
    else current.children.push(element)
    if (selfClosing) depth--
    else current = element
  }
  if (root === undefined || current !== undefined) bad('unclosed element')
  return root
}

export function parseXml(text: string): { ok: true; root: XmlElement } | SamlFailure {
  try {
    return { ok: true, root: run(text) }
  } catch (error) {
    if (error instanceof XmlError) return fail('saml_xml', error.message)
    throw error
  }
}
