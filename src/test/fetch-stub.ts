import { vi, type Mock } from 'vitest'

export interface StubResponseInit {
  status?: number
  contentType?: string
  headers?: Record<string, string>
}

export function stubHeaders(map: Record<string, string> = {}): { get: (name: string) => string | null } {
  const lower = new Map(Object.entries(map).map(([k, v]) => [k.toLowerCase(), v]))
  return { get: (name: string) => lower.get(name.toLowerCase()) ?? null }
}

export function stubResponse(body: unknown, init: StubResponseInit = {}): Response {
  const status = init.status ?? 200
  const contentType = init.contentType ?? 'application/json'
  const wire = typeof body === 'string' ? body : JSON.stringify(body)
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: `status-${status}`,
    headers: stubHeaders({ 'content-type': contentType, ...init.headers }),
    json: async () => (typeof body === 'string' ? JSON.parse(body) : body),
    text: async () => wire,
    clone: () => stubResponse(body, init),
  } as unknown as Response
}

export function mockFetchJson(body: unknown, init: StubResponseInit = {}): Mock {
  return vi.fn().mockResolvedValue(stubResponse(body, init))
}

export function mockFetchOk(status = 200): Mock {
  return vi.fn().mockResolvedValue(stubResponse({}, { status }))
}

export function mockFetchError(
  body: unknown,
  status: number,
  headers: Record<string, string> = {},
  contentType = 'application/json',
): Mock {
  return vi.fn().mockResolvedValue(stubResponse(body, { status, headers, contentType }))
}

export type FetchHandler = (body: Record<string, unknown> | null, url: string) => Response

export function stubFetch(handlers: [match: string, fn: FetchHandler][]): Mock {
  const f = vi.fn(async (input: unknown, init?: RequestInit) => {
    const url = String(input)
    const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null
    for (const [match, fn] of handlers) {
      if (url.includes(match)) return fn(body, url)
    }
    return stubResponse({ code: 'test.NOT_FOUND', message: `no stub for ${url}` }, { status: 404 })
  })
  globalThis.fetch = f as unknown as typeof fetch
  return f
}

export function sseResponse(frames: Array<string | { event?: string; data: string }>): Response {
  const enc = new TextEncoder()
  const chunks = frames.map((f) =>
    enc.encode(typeof f === 'string' ? `data: ${f}\n\n` : `${f.event ? `event: ${f.event}\n` : ''}data: ${f.data}\n\n`),
  )
  let i = 0
  return {
    status: 200,
    ok: true,
    headers: stubHeaders({ 'content-type': 'text/event-stream' }),
    body: {
      getReader: () => ({
        read: async () => (i < chunks.length ? { done: false, value: chunks[i++] } : { done: true, value: undefined }),
        releaseLock: () => {},
      }),
    },
  } as unknown as Response
}

export class FakeXHR {
  static instances: FakeXHR[] = []
  static handler: (xhr: FakeXHR, body: Blob) => void = () => {}

  upload: { onprogress: ((e: { loaded: number; total: number }) => void) | null } = { onprogress: null }
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  onabort: (() => void) | null = null
  status = 0
  url = ''
  requestHeaders = new Map<string, string>()
  private respHeaders = new Map<string, string>()

  open(_method: string, url: string): void {
    this.url = url
  }
  setRequestHeader(name: string, value: string): void {
    this.requestHeaders.set(name.toLowerCase(), value)
  }
  getResponseHeader(name: string): string | null {
    return this.respHeaders.get(name.toLowerCase()) ?? null
  }
  send(body: Blob): void {
    FakeXHR.instances.push(this)
    FakeXHR.handler(this, body)
  }
  abort(): void {
    this.onabort?.()
  }
  emitProgress(loaded: number, total = loaded): void {
    this.upload.onprogress?.({ loaded, total })
  }
  respond(status: number, etag?: string): void {
    this.status = status
    if (etag !== undefined) this.respHeaders.set('etag', etag)
    this.onload?.()
  }
}
