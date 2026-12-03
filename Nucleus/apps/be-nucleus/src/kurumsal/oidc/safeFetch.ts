// Bounded outbound HTTP for the OIDC client: no redirects, a timeout and a body size cap.
import type { Fetcher } from './types'

export const MAX_BODY_BYTES = 256 * 1024
export const FETCH_TIMEOUT_MS = 10_000

export type CappedInit = {
  method?: 'GET' | 'POST'
  headers?: { [name: string]: string }
  body?: string
  allowRedirectStatus?: boolean
}

export type CappedResult =
  | { ok: true; status: number; text: string }
  | { ok: false; reason: 'invalid_url' | 'network' | 'timeout' | 'redirect' | 'too_large'; detail: string }

type Failed = Extract<CappedResult, { ok: false }>

const LOOPBACK_HOSTS = ['localhost', '127.0.0.1', '[::1]']

function fail(reason: Failed['reason'], detail: string): Failed {
  return { ok: false, reason, detail }
}

function parseHttpUrl(value: string): URL | null {
  try {
    const url = new URL(value)
    const webScheme = url.protocol === 'http:' || url.protocol === 'https:'
    return webScheme && url.username === '' && url.password === '' ? url : null
  } catch {
    return null
  }
}

/** True for an http: URL whose host is not loopback. False for https, loopback and unparsable text. */
export function isInsecureHttp(url: string): boolean {
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'http:' && !LOOPBACK_HOSTS.includes(parsed.hostname)
  } catch {
    return false
  }
}

function errorResult(name: string): Failed {
  return fail(name === 'TimeoutError' || name === 'AbortError' ? 'timeout' : 'network', name)
}

async function discard(response: Response): Promise<undefined> {
  try {
    await response.body?.cancel()
  } catch {
    // The body is being thrown away; a failed cancel changes nothing.
  }
  return undefined
}

async function readCapped(response: Response): Promise<{ ok: true; text: string } | Failed> {
  const declared = response.headers.get('content-length')
  if (declared !== null && Number(declared) > MAX_BODY_BYTES) {
    await discard(response)
    return fail('too_large', 'body too large')
  }
  if (!response.body) return { ok: true, text: '' }
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > MAX_BODY_BYTES) {
      await reader.cancel().catch(() => undefined)
      return fail('too_large', 'body too large')
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return { ok: true, text: new TextDecoder().decode(bytes) }
}

async function handle(response: Response, allowRedirectStatus: boolean): Promise<CappedResult> {
  const { status } = response
  if (response.type === 'opaqueredirect' || (status >= 300 && status < 400)) {
    await discard(response)
    if (!allowRedirectStatus) return fail('redirect', status > 0 ? `HTTP ${status}` : 'opaque redirect')
    // An opaque redirect hides its status (0); report it as a plain 302.
    return { ok: true, status: status > 0 ? status : 302, text: '' }
  }
  const read = await readCapped(response)
  return read.ok ? { ok: true, status, text: read.text } : read
}

export async function fetchCapped(fetcher: Fetcher, url: string, init: CappedInit = {}): Promise<CappedResult> {
  if (!parseHttpUrl(url)) return fail('invalid_url', 'invalid url')
  const request: RequestInit = {
    method: init.method ?? 'GET',
    redirect: 'manual',
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  }
  if (init.headers) request.headers = init.headers
  if (init.body !== undefined) request.body = init.body
  try {
    return await handle(await fetcher(url, request), init.allowRedirectStatus === true)
  } catch (error) {
    return errorResult(error instanceof Error ? error.name : 'Error')
  }
}
