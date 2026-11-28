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
  onBytes?: (received: number, total: number) => void
}

export async function downloadPresignedBlob(url: string, filename: string, opts?: PresignDownloadOptions): Promise<void> {
  const { signal, onBytes } = opts ?? {}
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')

  let res: Response
  try {
    res = await fetch(url, { method: 'GET', credentials: 'omit', signal })
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e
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
  window.setTimeout(() => {
    a.remove()
    URL.revokeObjectURL(objectUrl)
  }, 1000)
}
