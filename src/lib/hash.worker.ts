// Web Worker — streams a File through the incremental SHA-256 loop (hash.ts) in
// 64 MiB slices so hashing never blocks the UI thread nor buffers the file whole.
// Structured clone passes the File by reference (zero copy). Protocol:
//   in : { file: File }
//   out: { type: 'progress', pct }* then { type: 'done', hex } or { type: 'error', message }
// Instantiated via `new Worker(new URL('./hash.worker.ts', import.meta.url), { type: 'module' })`.
import { hashBlobSha256 } from './hash'

// self is typed as Window under the DOM lib; narrow to the worker-global surface used.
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
