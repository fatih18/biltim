// Small read helpers over the XmlElement tree, and XML escaping for output.
import type { XmlElement } from './xml'

export function childElements(element: XmlElement): XmlElement[] {
  const out: XmlElement[] = []
  for (const child of element.children) if (typeof child !== 'string') out.push(child)
  return out
}

/** Direct child elements with the given namespace and local name. */
export function children(element: XmlElement, ns: string, local: string): XmlElement[] {
  return childElements(element).filter((child) => child.ns === ns && child.local === local)
}

export function firstChild(element: XmlElement, ns: string, local: string): XmlElement | undefined {
  return children(element, ns, local)[0]
}

/** Every element below `element`, in document order (the element itself excluded). */
export function descendants(element: XmlElement): XmlElement[] {
  const out: XmlElement[] = []
  const stack: XmlElement[] = [...childElements(element)].reverse()
  for (let node = stack.pop(); node !== undefined; node = stack.pop()) {
    out.push(node)
    stack.push(...childElements(node).reverse())
  }
  return out
}

/** Value of an unqualified attribute. */
export function attr(element: XmlElement, name: string): string | undefined {
  return element.attrs.find((a) => a.ns === '' && a.local === name && a.prefix === '')?.value
}

export function textOf(element: XmlElement): string {
  let out = ''
  for (const child of element.children) out += typeof child === 'string' ? child : textOf(child)
  return out
}

export function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}
