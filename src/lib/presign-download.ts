// Presigned GET → 本地文件。`.oxlintrc.json` 例外清单里登记的模块：这里的裸 fetch 不是
// 抄近路，而是三条契约各排除一次 apiFetch/gatewayFetch —— url 是存储桶的跨源预签名链接
// （buildUrl 会给它拼上 /api 前缀）、响应是对象本体没有 envelope 可 peel、授权已签在 URL
// 里所以不得带 cookie（credentials:'omit'，与 gatewayFetch 同纪律）。
//
// 为什么不直接把 <a href> 指向那条 URL：`download` 属性在同源 Blob URL 上才生效，而
// `originalPath` 是这条出口唯一的可读文件名 —— 后端 SaasKit 2.4.0 签不出
// response-content-disposition，对象本体叫 `blobs/{sha256}`（openapi.yaml 的 /files 描述）。
// 也就是说「落地文件名是人的名字而不是 64 位十六进制」就是本模块存在的全部理由；把它退化成
// 直链，等于把 gh #198 花一整条 issue 换回来的那半件事扔掉。代价是一份内存副本，上限 4 GiB
// （ADR-0045 pin 上限），单文件一次性取完。
export class PresignDownloadError extends Error {
  code: 'PRESIGN_NETWORK' | 'PRESIGN_STATUS'
  status?: number

  constructor(code: PresignDownloadError['code'], message: string, status?: number) {
    super(message)
    this.name = 'PresignDownloadError'
    this.code = code
    if (status !== undefined) this.status = status
  }
}

export type PresignDownloadOptions = {
  signal?: AbortSignal
  /** 每收到一块调一次：已收字节与声明总长（总长 0 = 未知，调用方只显示绝对数）。 */
  onBytes?: (received: number, total: number) => void
}

/** 取回一个预签名对象并另存为 `filename`。失败一律抛出，不静默降级回直链。 */
export async function downloadPresignedBlob(url: string, filename: string, opts?: PresignDownloadOptions): Promise<void> {
  const { signal, onBytes } = opts ?? {}
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')

  let res: Response
  try {
    res = await fetch(url, { method: 'GET', credentials: 'omit', signal })
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e
    // CORS 与断网在这一条上不可分辨（TypeError，无 status）。桶侧没放 GET 就是这个形状，
    // 所以宁可显式失败也不能改回直链 —— 降级会让文件名问题连同 CORS 一起被藏起来。
    throw new PresignDownloadError('PRESIGN_NETWORK', 'Presigned GET failed — network or bucket CORS')
  }
  if (!res.ok) throw new PresignDownloadError('PRESIGN_STATUS', `Presigned GET returned ${res.status}`, res.status)

  const total = Number(res.headers.get('content-length') ?? '0') || 0
  const chunks: BlobPart[] = []
  if (res.body) {
    const reader = res.body.getReader()
    let received = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      if (value) {
        chunks.push(value)
        received += value.byteLength
        onBytes?.(received, total)
      }
    }
  } else {
    const blob = await res.blob()
    chunks.push(blob)
    onBytes?.(blob.size, total || blob.size)
  }

  const objectUrl = URL.createObjectURL(new Blob(chunks))
  const a = document.createElement('a')
  a.href = objectUrl
  a.download = filename
  a.rel = 'noopener'
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  // 交出去之后不能马上收：Chromium 会在同一轮任务里才把下载真正接手，此时 remove +
  // revoke 会让它判成 cancelled（0ms 定时器实测复现）。下载一旦开始就不再引用这个 URL 对象，
  // 所以缓冲只需盖住「点击 → 开始」，不是盖住整个传输。
  window.setTimeout(() => {
    a.remove()
    URL.revokeObjectURL(objectUrl)
  }, 1000)
}
