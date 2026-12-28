/*
 * The action layer hands monitoring bodies over untyped, so they are narrowed
 * here, value by value, instead of being cast to a hand-written shape.
 */

export type Json = string | number | boolean | null | undefined | Json[] | { [key: string]: Json }

export type JsonObject = { [key: string]: Json }

export function isObject(value: Json): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** `at(snapshot, 'system.cpu.usage')`; undefined when any step is missing. */
export function at(value: Json, path: string): Json {
  let node = value
  for (const key of path.split('.')) {
    if (!isObject(node)) return undefined
    node = node[key]
  }
  return node
}

export function num(value: Json, path: string): number | null {
  const found = at(value, path)
  return typeof found === 'number' && Number.isFinite(found) ? found : null
}

export function text(value: Json, path: string): string {
  const found = at(value, path)
  return typeof found === 'string' ? found : ''
}

export function list(value: Json, path: string): Json[] {
  const found = at(value, path)
  return Array.isArray(found) ? found : []
}

/** A `{ name: count }` map such as `requests.byStatus`; anything that is not a number is dropped. */
export function counts(value: Json, path: string): Record<string, number> {
  const found = at(value, path)
  const out: Record<string, number> = {}
  if (!isObject(found)) return out
  for (const [key, count] of Object.entries(found)) {
    if (typeof count === 'number' && Number.isFinite(count)) out[key] = count
  }
  return out
}
