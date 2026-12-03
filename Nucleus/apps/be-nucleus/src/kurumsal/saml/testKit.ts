// Test key and self-signed X.509 certificate, built by hand (DER). No bun:test imports.
export type TestKey = { privateKey: CryptoKey; certificate: string }

const RSA_PKCS1 = { name: 'RSASSA-PKCS1-v1_5' }

function concat(parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(new ArrayBuffer(parts.reduce((n, p) => n + p.length, 0)))
  let at = 0
  for (const p of parts) {
    out.set(p, at)
    at += p.length
  }
  return out
}

function lengthBytes(n: number): Uint8Array {
  if (n < 128) return Uint8Array.of(n)
  const bytes: number[] = []
  for (let v = n; v > 0; v = Math.floor(v / 256)) bytes.unshift(v % 256)
  return Uint8Array.of(128 + bytes.length, ...bytes)
}

function der(tag: number, ...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const body = concat(parts)
  return concat([Uint8Array.of(tag), lengthBytes(body.length), body])
}

const text = (value: string) => new TextEncoder().encode(value)
const oid = (...bytes: number[]) => der(0x06, Uint8Array.of(...bytes))
const SHA256_RSA = der(0x30, oid(0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x0b), der(0x05))

function name(commonName: string): Uint8Array {
  return der(0x30, der(0x31, der(0x30, oid(0x55, 0x04, 0x03), der(0x0c, text(commonName)))))
}

export function toBase64(bytes: ArrayBuffer | Uint8Array): string {
  return Buffer.from(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)).toString('base64')
}

export async function makeTestKey(commonName = 'idp.test', bits = 2048): Promise<TestKey> {
  const pair = await crypto.subtle.generateKey(
    { ...RSA_PKCS1, modulusLength: bits, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify'],
  )
  const spki = new Uint8Array(await crypto.subtle.exportKey('spki', pair.publicKey))
  const tbs = der(
    0x30,
    der(0xa0, der(0x02, Uint8Array.of(2))),
    der(0x02, Uint8Array.of(1, 2, 3, 4)),
    SHA256_RSA,
    name(commonName),
    der(0x30, der(0x17, text('260101000000Z')), der(0x17, text('360101000000Z'))),
    name(commonName),
    spki,
  )
  const signature = new Uint8Array(await crypto.subtle.sign(RSA_PKCS1, pair.privateKey, tbs))
  const certificate = der(0x30, tbs, SHA256_RSA, der(0x03, Uint8Array.of(0), signature))
  return { privateKey: pair.privateKey, certificate: toBase64(certificate) }
}

export async function signText(key: TestKey, value: string): Promise<string> {
  return toBase64(await crypto.subtle.sign(RSA_PKCS1, key.privateKey, text(value)))
}

export async function digestText(value: string): Promise<string> {
  return toBase64(await crypto.subtle.digest('SHA-256', text(value)))
}
