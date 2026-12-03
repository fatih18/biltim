// Readers for the already-verified Assertion: attributes and small value helpers.
import { attr, children, textOf } from './dom'
import { NS } from './types'
import type { XmlElement } from './xml'

const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/

/** Epoch seconds of a UTC xs:dateTime, or undefined when malformed. */
export function instantSeconds(value: string | undefined): number | undefined {
  if (value === undefined || !INSTANT.test(value)) return undefined
  const ms = Date.parse(value)
  return Number.isNaN(ms) ? undefined : ms / 1000
}

/** Every Attribute under both its Name and, when present, its FriendlyName. */
export function readAttributes(assertion: XmlElement): { [name: string]: string[] } {
  const map = new Map<string, string[]>()
  const add = (key: string, values: string[]) => {
    map.set(key, [...(map.get(key) ?? []), ...values])
  }
  for (const statement of children(assertion, NS.assertion, 'AttributeStatement')) {
    for (const attribute of children(statement, NS.assertion, 'Attribute')) {
      const values = children(attribute, NS.assertion, 'AttributeValue').map((v) => textOf(v).trim())
      const name = attr(attribute, 'Name')
      const friendly = attr(attribute, 'FriendlyName')
      if (name !== undefined && name !== '') add(name, values)
      if (friendly !== undefined && friendly !== '') add(friendly, values)
    }
  }
  return Object.fromEntries(map)
}
