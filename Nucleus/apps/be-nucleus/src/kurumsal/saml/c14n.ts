// Exclusive XML Canonicalization 1.0 (without comments) over XmlElement trees.
import type { XmlElement } from './xml'

export type C14nOptions = { omit?: XmlElement; inclusivePrefixes?: string[] }

function inScope(element: XmlElement, prefix: string): string | undefined {
  for (let node: XmlElement | undefined = element; node !== undefined; node = node.parent) {
    const hit = node.nsDecls.find((d) => d.prefix === prefix)
    if (hit !== undefined) return hit.uri
  }
  return undefined
}

function escapeText(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('\r', '&#xD;')
}

function escapeAttribute(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('"', '&quot;')
    .replaceAll('\t', '&#x9;')
    .replaceAll('\n', '&#xA;')
    .replaceAll('\r', '&#xD;')
}

function byCodeUnit(a: string, b: string): number {
  if (a < b) return -1
  return a > b ? 1 : 0
}

function write(element: XmlElement, rendered: Map<string, string>, options: C14nOptions, inclusive: Set<string>): string {
  const wanted = new Set<string>([element.prefix])
  for (const a of element.attrs) if (a.prefix !== '' && a.prefix !== 'xml') wanted.add(a.prefix)
  for (const p of inclusive) wanted.add(p)
  const next = new Map(rendered)
  const decls: { prefix: string; uri: string }[] = []
  for (const prefix of wanted) {
    if (prefix === 'xml') continue
    const uri = inScope(element, prefix)
    if (uri === undefined) continue
    if (prefix !== '' && uri === '') continue
    if ((rendered.get(prefix) ?? '') === uri && (prefix === '' || rendered.has(prefix))) continue
    decls.push({ prefix, uri })
    next.set(prefix, uri)
  }
  decls.sort((a, b) => byCodeUnit(a.prefix, b.prefix))
  const attrs = [...element.attrs].sort((a, b) => byCodeUnit(a.ns, b.ns) || byCodeUnit(a.local, b.local))
  let out = `<${element.name}`
  for (const d of decls) out += d.prefix === '' ? ` xmlns="${escapeAttribute(d.uri)}"` : ` xmlns:${d.prefix}="${escapeAttribute(d.uri)}"`
  for (const a of attrs) out += ` ${a.name}="${escapeAttribute(a.value)}"`
  out += '>'
  for (const child of element.children) {
    if (typeof child === 'string') out += escapeText(child)
    else if (child !== options.omit) out += write(child, next, options, inclusive)
  }
  return `${out}</${element.name}>`
}

export function canonicalize(element: XmlElement, options: C14nOptions = {}): string {
  const inclusive = new Set((options.inclusivePrefixes ?? []).map((p) => (p === '#default' ? '' : p)))
  return write(element, new Map(), options, inclusive)
}
