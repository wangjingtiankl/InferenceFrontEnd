import { hashBlobSha256 } from './hash'

const worker = self as unknown as {
  onmessage: ((e: MessageEvent<{ file: File }>) => void) | null
  postMessage: (msg: { type: string; pct?: number; hex?: string; message?: string }) => void
}

worker.onmessage = async (e) => {
  try {
    const hex = await hashBlobSha256(e.data.file, {
      onProgress: (pct) => worker.postMessage({ type: 'progress', pct }),
    })
    worker.postMessage({ type: 'done', hex })
  } catch (err) {
    worker.postMessage({ type: 'error', message: err instanceof Error ? err.message : String(err) })
  }
}
