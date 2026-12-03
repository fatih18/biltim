import { createHmac, timingSafeEqual } from 'node:crypto'
import type { Env } from '../serverOptions'

/** Sealed, expiring tokens (cookies, the internal broker): WebCrypto AES-256-GCM. */

export const FLOW_LABEL = 'biltim-kurumsal-flow-v1'
export const ID_LABEL = 'biltim-kurumsal-id-v1'
export const BROKER_LABEL = 'biltim-kurumsal-broker-v1'
export const BROKER_SECRET_LABEL = 'biltim-kurumsal-broker-secret-v1'

/** A secret derived from SESSION_TOKEN_SECRET, one per purpose; undefined when that variable is empty. */
export function derivedSecret(env: Env, label: string): string | undefined {
  const session = env.SESSION_TOKEN_SECRET
  if ((session ?? '').trim() === '') return undefined
  return createHmac('sha256', session ?? '').update(label).digest('hex')
}

const encoder = new TextEncoder()
const decoder = new TextDecoder()

const toBase64Url = (bytes: Uint8Array): string => Buffer.from(bytes).toString('base64url')
function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const bytes = Buffer.from(text, 'base64url')
  const copy = new Uint8Array(new ArrayBuffer(bytes.length))
  copy.set(bytes)
  return copy
}

async function importKey(secret: string): Promise<CryptoKey> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(secret))
  return crypto.subtle.importKey('raw', digest, 'AES-GCM', false, ['encrypt', 'decrypt'])
}

export async function seal(text: string, secret: string, ttlSeconds: number, now: number): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const payload = JSON.stringify({ t: text, e: now + ttlSeconds })
  const body = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await importKey(secret), encoder.encode(payload))
  return `${toBase64Url(iv)}.${toBase64Url(new Uint8Array(body))}`
}

export async function open(token: string, secret: string, now: number): Promise<string | null> {
  try {
    const parts = token.split('.')
    if (parts.length !== 2) return null
    const iv = fromBase64Url(parts[0] ?? '')
    if (iv.length !== 12) return null
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      await importKey(secret),
      fromBase64Url(parts[1] ?? ''),
    )
    const payload: { t?: string; e?: number } = JSON.parse(decoder.decode(plain))
    if (typeof payload.t !== 'string' || typeof payload.e !== 'number') return null
    return payload.e > now ? payload.t : null
  } catch {
    return null
  }
}

export function sameText(a: string, b: string): boolean {
  const left = Buffer.from(a)
  const right = Buffer.from(b)
  return left.length === right.length && timingSafeEqual(left, right)
}
