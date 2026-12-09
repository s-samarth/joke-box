/**
 * Knowing when we're really offline (network.ts): the server's own /health has to answer "ok",
 * a wifi sign-in page doesn't count, and after a lost request we keep asking until it answers.
 */
import { onlineManager } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isConnectionFailure, isForeign, isOnline, lostConnection, NetworkError, serverAnswers } from './network'

const ORIGIN = 'https://jokebox.example'
/** A reply from /health, or from somewhere a sign-in page sent us. */
const reply = (body: unknown, more: { status?: number; redirectedTo?: string } = {}) => {
  const response = Response.json(body, { status: more.status ?? 200 })
  if (more.redirectedTo) {
    Object.defineProperty(response, 'redirected', { value: true })
    Object.defineProperty(response, 'url', { value: more.redirectedTo })
  }
  return response
}
const serve = (answer: () => Promise<Response>) => {
  const fetch = vi.fn(answer)
  vi.stubGlobal('fetch', fetch)
  return fetch
}
const settle = () => vi.advanceTimersByTimeAsync(0)

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('location', { origin: ORIGIN })
  vi.stubGlobal('navigator', { onLine: true })
  onlineManager.setOnline(true)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  onlineManager.setOnline(true)
})

describe('serverAnswers', () => {
  it('is true only when our server says ok', async () => {
    serve(async () => reply({ status: 'ok' }))
    expect(await serverAnswers()).toBe(true)
    serve(async () => reply({ status: 'starting' }))
    expect(await serverAnswers()).toBe(false)
    serve(async () => reply({ status: 'ok' }, { status: 503 }))
    expect(await serverAnswers()).toBe(false)
  })

  it("doesn't trust a wifi sign-in page that answers for everything", async () => {
    serve(async () => reply({ status: 'ok' }, { redirectedTo: 'https://cafe-wifi.example/login' }))
    expect(await serverAnswers()).toBe(false)
  })

  it('is false when the request never gets through, or the page is not JSON', async () => {
    serve(async () => { throw new TypeError('Failed to fetch') })
    expect(await serverAnswers()).toBe(false)
    serve(async () => new Response('<html>Fake sign-in</html>'))
    expect(await serverAnswers()).toBe(false)
  })

  it('asks without the cache, and gives up after the timeout', async () => {
    const fetch = serve(async () => reply({ status: 'ok' }))
    await serverAnswers(1234)
    const [path, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(path).toBe('/health')
    expect(init.cache).toBe('no-store')
    expect(init.signal).toBeInstanceOf(AbortSignal)
  })
})

describe('telling a lost connection from an error', () => {
  it('counts fetch failures and timeouts, not server errors', () => {
    expect(isConnectionFailure(new TypeError('Failed to fetch'))).toBe(true)
    expect(isConnectionFailure(new DOMException('Timed out', 'TimeoutError'))).toBe(true)
    expect(isConnectionFailure(new Error('500'))).toBe(false)
    expect(new NetworkError().message).toMatch(/offline/)
  })

  it('knows a redirect to another site from our own', () => {
    expect(isForeign(reply({}, { redirectedTo: 'https://cafe-wifi.example/' }))).toBe(true)
    expect(isForeign(reply({}, { redirectedTo: `${ORIGIN}/health` }))).toBe(false)
    expect(isForeign(reply({}))).toBe(false)
  })
})

describe('lostConnection', () => {
  it('goes offline, keeps asking every 10 seconds, and comes back once the server answers', async () => {
    let up = false
    const fetch = serve(async () => (up ? reply({ status: 'ok' }) : Promise.reject(new TypeError('Failed to fetch'))))
    lostConnection()
    expect(isOnline()).toBe(false)
    await settle()
    expect(fetch).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(isOnline()).toBe(false)
    up = true
    await vi.advanceTimersByTimeAsync(10_000)
    expect(isOnline()).toBe(true)
    await vi.advanceTimersByTimeAsync(30_000)
    expect(fetch).toHaveBeenCalledTimes(3) // stopped asking once it was back
  })

  it("doesn't ask the server while the phone itself says it has no connection", async () => {
    vi.stubGlobal('navigator', { onLine: false })
    const fetch = serve(async () => reply({ status: 'ok' }))
    lostConnection()
    await settle()
    expect(isOnline()).toBe(false)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('does nothing when already offline, so a burst of failures asks once', async () => {
    const fetch = serve(async () => Promise.reject(new TypeError('Failed to fetch')))
    lostConnection()
    lostConnection()
    lostConnection()
    await settle()
    expect(fetch).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(fetch).toHaveBeenCalledTimes(2)
    serve(async () => reply({ status: 'ok' })) // back, so the probing stops before the next test
    await vi.advanceTimersByTimeAsync(10_000)
    expect(isOnline()).toBe(true)
  })
})
