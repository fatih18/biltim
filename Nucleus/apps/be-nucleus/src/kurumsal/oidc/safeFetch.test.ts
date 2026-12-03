import { describe, expect, test } from 'bun:test'
import { fetchCapped, FETCH_TIMEOUT_MS, isInsecureHttp, MAX_BODY_BYTES } from './safeFetch'
import type { Fetcher } from './types'

const answer = (response: Response): Fetcher => async () => response

function streamOf(chunks: Uint8Array[], onCancel?: () => void): Response {
  let index = 0
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      const chunk = chunks[index++]
      if (chunk) controller.enqueue(chunk)
      else controller.close()
    },
    cancel() {
      onCancel?.()
    },
  })
  return new Response(body, { status: 200 })
}

describe('constants', () => {
  test('values', () => {
    expect(MAX_BODY_BYTES).toBe(262144)
    expect(FETCH_TIMEOUT_MS).toBe(10000)
  })
})

describe('fetchCapped', () => {
  test('reads a small body', async () => {
    expect(await fetchCapped(answer(new Response('hello', { status: 200 })), 'https://x/a')).toEqual({
      ok: true,
      status: 200,
      text: 'hello',
    })
  })

  test('passes redirect manual, a signal, method, headers and body', async () => {
    let seen: RequestInit | undefined
    const fetcher: Fetcher = async (_url, init) => {
      seen = init
      return new Response('', { status: 200 })
    }
    await fetchCapped(fetcher, 'https://x/a', { method: 'POST', headers: { A: 'b' }, body: 'k=v' })
    expect(seen?.redirect).toBe('manual')
    expect(seen?.signal).toBeDefined()
    expect(seen?.method).toBe('POST')
    expect(seen?.body).toBe('k=v')
  })

  test('a response without a body yields empty text', async () => {
    const result = await fetchCapped(answer(new Response(null, { status: 204 })), 'https://x/a')
    expect(result).toEqual({ ok: true, status: 204, text: '' })
  })

  test('non-2xx statuses are returned with their text', async () => {
    const result = await fetchCapped(answer(new Response('{"error":"x"}', { status: 400 })), 'https://x/a')
    expect(result).toEqual({ ok: true, status: 400, text: '{"error":"x"}' })
  })

  test('urls: only plain http(s) are accepted', async () => {
    let called = 0
    const fetcher: Fetcher = async () => {
      called++
      return new Response('')
    }
    for (const url of ['https://user:pw@x/a', 'https://user@x/a', 'ftp://x/a', 'javascript:1', 'nonsense', '']) {
      const result = await fetchCapped(fetcher, url)
      expect(!result.ok && result.reason).toBe('invalid_url')
    }
    expect(called).toBe(0)
  })

  test('3xx is refused, never followed, and the detail has no query', async () => {
    const redirect = new Response(null, { status: 302, headers: { Location: 'https://evil/steal?secret=1' } })
    const result = await fetchCapped(answer(redirect), 'https://x/a?code=secret')
    expect(!result.ok && result.reason).toBe('redirect')
    expect(!result.ok && result.detail).toBe('HTTP 302')
  })

  test('allowRedirectStatus returns the 3xx as ok with empty text', async () => {
    const redirect = new Response('page', { status: 302, headers: { Location: 'https://x/b' } })
    const result = await fetchCapped(answer(redirect), 'https://x/a', { allowRedirectStatus: true })
    expect(result).toEqual({ ok: true, status: 302, text: '' })
  })

  test('Content-Length above the cap is refused and the body is cancelled', async () => {
    let cancelled = false
    const body = new ReadableStream<Uint8Array>({
      cancel() {
        cancelled = true
      },
    })
    const response = new Response(body, { status: 200, headers: { 'Content-Length': String(MAX_BODY_BYTES + 1) } })
    const result = await fetchCapped(answer(response), 'https://x/a')
    expect(!result.ok && result.reason).toBe('too_large')
    expect(cancelled).toBe(true)
  })

  test('a streamed body is cut once it passes the cap, and the reader is cancelled', async () => {
    let cancelled = false
    const chunk = new Uint8Array(100 * 1024).fill(120)
    const response = streamOf([chunk, chunk, chunk, chunk], () => {
      cancelled = true
    })
    const result = await fetchCapped(answer(response), 'https://x/a')
    expect(!result.ok && result.reason).toBe('too_large')
    expect(cancelled).toBe(true)
  })

  test('a body of exactly the cap is accepted', async () => {
    const result = await fetchCapped(answer(streamOf([new Uint8Array(MAX_BODY_BYTES).fill(120)])), 'https://x/a')
    expect(result.ok && result.text.length).toBe(MAX_BODY_BYTES)
  })

  test('errors become network or timeout, detail is the error name only', async () => {
    const down: Fetcher = async () => {
      throw new TypeError('connect ECONNREFUSED secret-host')
    }
    const first = await fetchCapped(down, 'https://x/a')
    expect(first).toEqual({ ok: false, reason: 'network', detail: 'TypeError' })
    const slow: Fetcher = async () => {
      throw new DOMException('timed out', 'TimeoutError')
    }
    const second = await fetchCapped(slow, 'https://x/a')
    expect(second).toEqual({ ok: false, reason: 'timeout', detail: 'TimeoutError' })
  })
})

describe('isInsecureHttp', () => {
  const table: [string, boolean][] = [
    ['http://idp.example.com/realms/a', true],
    ['http://172.26.16.27:3000/x', true],
    ['https://idp.example.com', false],
    ['http://localhost:8080/x', false],
    ['http://127.0.0.1:9000', false],
    ['http://[::1]:9000/x', false],
    ['ftp://idp.example.com', false],
    ['not a url', false],
    ['', false],
  ]
  for (const [url, expected] of table) {
    test(`${url || '(empty)'} -> ${expected}`, () => {
      expect(isInsecureHttp(url)).toBe(expected)
    })
  }
})
