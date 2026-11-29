
export type EnvelopeMeta = Record<string, unknown>

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

export function peelEnvelopeWithMeta<T, M = EnvelopeMeta>(raw: unknown): { data: T; meta?: M } {
  let cur: unknown = raw
  let meta: unknown = undefined
  for (let i = 0; i < 4; i++) {
    if (!isRecord(cur)) break
    if (!('data' in cur)) break
    const d = (cur as Record<string, unknown>).data
    if (d === undefined || d === cur) break
    if (d === null) break
    if (meta === undefined && 'meta' in cur && cur.meta !== undefined) {
      meta = cur.meta
    }
    const wasSuccessEnvelope = 'success' in cur
    cur = d
    if (wasSuccessEnvelope) break
  }
  return meta !== undefined ? { data: cur as T, meta: meta as M } : { data: cur as T }
}

export function peelEnvelope<T>(raw: unknown): T {
  return peelEnvelopeWithMeta<T>(raw).data
}
