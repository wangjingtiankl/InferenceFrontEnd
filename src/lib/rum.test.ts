import { afterEach, describe, expect, it, vi } from 'vitest'
import { onCLS, onINP, onLCP } from 'web-vitals'
import { initLandingRum } from './rum'

vi.mock('web-vitals', () => ({
  onCLS: vi.fn(),
  onINP: vi.fn(),
  onLCP: vi.fn(),
}))

const sendBeacon = vi.fn((_endpoint: string, _body: URLSearchParams) => true)

afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe('landing web-vitals reporting', () => {
  it('stays silent without an endpoint, then subscribes once and beacons the vital', async () => {
    Object.defineProperty(window.navigator, 'sendBeacon', { configurable: true, value: sendBeacon })
    vi.stubEnv('VITE_RUM_ENDPOINT', '')
    initLandingRum()
    expect(onCLS).not.toHaveBeenCalled()
    expect(onINP).not.toHaveBeenCalled()
    expect(onLCP).not.toHaveBeenCalled()
    expect(sendBeacon).not.toHaveBeenCalled()

    vi.stubEnv('VITE_RUM_ENDPOINT', 'https://rum.example.test/vitals')
    initLandingRum()
    initLandingRum()
    expect(onCLS).toHaveBeenCalledTimes(1)
    expect(onINP).toHaveBeenCalledTimes(1)
    expect(onLCP).toHaveBeenCalledTimes(1)

    const callback = vi.mocked(onLCP).mock.calls[0]?.[0]
    expect(callback).toBeDefined()
    callback?.({
      name: 'LCP',
      value: 1234,
      rating: 'good',
      delta: 1234,
      id: 'vital-1',
      navigationType: 'navigate',
    } as never)

    expect(sendBeacon).toHaveBeenCalledTimes(1)
    const [endpoint, body] = sendBeacon.mock.calls[0]!
    expect(endpoint).toBe('https://rum.example.test/vitals')
    expect(Object.fromEntries(body as URLSearchParams)).toMatchObject({
      name: 'LCP',
      value: '1234',
      rating: 'good',
      id: 'vital-1',
      path: window.location.pathname,
    })
  })
})
