// 共享的 fetch / XHR 桩 —— src/ 单元测试的**单一实现**（#38）。
//
// 事故形态（AI-friendliness 审计 4.2）：同一个 fetch 桩在 9 个 suite 里各写了一份 ——
// 五份 `mockFetchJson` 逐字相同；两份错误桩（transport.contract 的 `mockFetchError` 与
// report.test 的 `mockErrorFetch`）签名不同而语义相同；upload.test 另有一份 `jsonRes` +
// `FakeXHR` + `stubFetch`；request-policy 又有一份 `resLike`。桩一多，「wire 形状到底长什么
// 样」就没有单一答案了 —— 而形状正是 transport.contract 那份存在的理由。
//
// 这里只放**形状**（Response 的最小实现 + 换 globalThis.fetch 的手法），不放断言：
// 断言属于各自的 suite。
//
// 一条形状约定（为什么 text() 与 json() 必须讲同一个故事）：真实 Response 的 body 只能读
// 一次，而错误分类器（src/lib/api.ts 的 `parseErrorInner`）**只**读 `text()`，再从那段
// 文本里探 JSON —— 所以 `text()` 必须给出序列化的 wire 形态，`json()` 必须给出同一个 body
// 的对象形态。两者不一致的桩，会让「用户看到的 message 是原文还是解析后的对象」在测试与
// 线上分叉。
//
// 导出一览（这一份就是全部）：`stubResponse` —— Response 形状的**唯一**构件（body 在前，
// 元数据在 init 里）；`mockFetchJson` / `mockFetchOk` / `mockFetchError` —— fetch 桩；
// `stubFetch` —— 按 URL 分派并顺带装上 globalThis.fetch；`FakeXHR` —— XHR 双；
// `stubHeaders` —— 大小写不敏感的 header 读取；`sseResponse` —— SSE 帧 → 可被 readSSE 读的
// body。
import { vi, type Mock } from 'vitest'

export interface StubResponseInit {
  /** 默认 200。 */
  status?: number
  /** 默认 'application/json'。 */
  contentType?: string
  /** 额外响应头（如 retry-after、x-request-id）；键大小写不敏感。 */
  headers?: Record<string, string>
}

/** 大小写不敏感的 header 读取 —— 真实 Headers 就是这样（`Content-Type` 与 `content-type` 同义）。 */
export function stubHeaders(map: Record<string, string> = {}): { get: (name: string) => string | null } {
  const lower = new Map(Object.entries(map).map(([k, v]) => [k.toLowerCase(), v]))
  return { get: (name: string) => lower.get(name.toLowerCase()) ?? null }
}

/**
 * 一个 Response 形状的最小实现 —— 成功与失败共用这一份。
 *
 * body 传对象 → `text()` 给出它的序列化形态；传字符串 → `text()` 原样给出（可以是
 * 非 JSON 的错误正文，错误分类器要的就是那段原文）。
 */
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

/** 成功 JSON 的 fetch 桩 —— 永远 resolve 同一份 Response 的 vi.fn。 */
export function mockFetchJson(body: unknown, init: StubResponseInit = {}): Mock {
  return vi.fn().mockResolvedValue(stubResponse(body, init))
}

/** 只要「这次调用成功」时用的 fetch 桩 —— 响应体没人读（信标、探活）。 */
export function mockFetchOk(status = 200): Mock {
  return vi.fn().mockResolvedValue(stubResponse({}, { status }))
}

/**
 * 错误响应的 fetch 桩 —— wire 形态由 `text()` 给出（错误分类器只读它），`json()` 给
 * 同一件事的对象形态。
 */
export function mockFetchError(
  body: unknown,
  status: number,
  headers: Record<string, string> = {},
  contentType = 'application/json',
): Mock {
  return vi.fn().mockResolvedValue(stubResponse(body, { status, headers, contentType }))
}

/** `stubFetch` 的分派器：拿到解析过的请求体与 URL，返回一个 Response。 */
export type FetchHandler = (body: Record<string, unknown> | null, url: string) => Response

/**
 * 按 URL 片段分派的 fetch 桩 —— **顺带装上 globalThis.fetch** 并把它返回。
 * 未命中任何片段的路由答 404（不是静默成功）：静默成功会让「这个请求本该失败」变成
 * 一条通过的空断言。
 */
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

/**
 * SSE 响应 —— 帧拼成一个可被 `readSSE` 读的 body。
 *
 * 帧是 `data:` 的载荷（字符串），或带事件名的 `{ event, data }`（Anthropic 风格）。
 * 少了 `event` 就是普通 `data:` 帧。
 */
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

/**
 * 假 XHR —— 预签名 PUT 那条腿（jsdom 没有真 XHR 上传）。`handler` 由 suite 决定这条腿
 * 怎么答；`instances` 让 suite 事后核对发出了几次、带了什么请求头。
 */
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
